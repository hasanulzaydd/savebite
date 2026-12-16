import nodemailer from 'nodemailer'
import { EmailMessage } from '../models/EmailMessage.js'
import { Notification } from '../models/Notification.js'
import { Order } from '../models/Order.js'

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character])
}

export async function createNotification({ userId, type = 'order', title, message, href }) {
  return Notification.create({ user: userId, type, title, message, href })
}

export function buildPickupReminderEmail({ user, order, shopName, itemNames }) {
  const pickup = new Date(order.pickupAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' })
  const subject = 'Reminder: your SaveBite pickup is coming up'
  const text = `Hello ${user.name},\n\nA reminder about your SaveBite pickup.\n\n${itemNames}\nShop: ${shopName}\nPickup time: ${pickup}\nPickup code: ${order.pickupCode}\n\nPlease show your pickup code at the shop.\n\nThe SaveBite Team`
  const html = `<div style="background:#f5f2e9;padding:32px 16px;font-family:Arial,sans-serif;color:#171717"><div style="max-width:560px;margin:auto;background:#fffdf7;border-radius:16px;overflow:hidden"><div style="background:#171717;color:white;padding:22px 28px;font-size:22px;font-weight:bold">SaveBite</div><div style="padding:28px"><p style="color:#555">Hello ${escapeHtml(user.name)},</p><h1 style="font-size:22px">Your pickup is coming up</h1><p>This is a reminder about the food you reserved.</p><div style="background:#f2eee3;border-radius:12px;padding:18px;margin:22px 0"><p style="margin:0 0 10px"><strong>Items:</strong> ${escapeHtml(itemNames)}</p><p style="margin:0 0 10px"><strong>Shop:</strong> ${escapeHtml(shopName)}</p><p style="margin:0 0 10px"><strong>Pickup time:</strong> ${escapeHtml(pickup)}</p><p style="margin:0"><strong>Pickup code:</strong> <span style="font-size:20px;letter-spacing:3px;font-weight:bold">${escapeHtml(order.pickupCode)}</span></p></div><p>Please show your pickup code at the shop.</p><p style="color:#777;font-size:13px;margin-top:28px">The SaveBite Team</p></div></div></div>`
  return { subject, text, html, pickup }
}

export async function sendPickupReminderEmail({ user, order, shopName, itemNames }) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env
  const { subject, text, html } = buildPickupReminderEmail({ user, order, shopName, itemNames })

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    await EmailMessage.findOneAndUpdate(
      { order: order._id, kind: 'pickup-reminder' },
      { $setOnInsert: {
        user: user._id,
        from: 'SaveBite <no-reply@savebite.local>',
        to: user.email,
        subject,
        text,
        html,
        delivery: 'simulated',
      } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    )
    console.info(`[email prototype] Saved pickup reminder preview for ${user.email}`)
    return 'simulated'
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  })
  const result = await transporter.sendMail({ from: SMTP_FROM || SMTP_USER, to: user.email, subject, text, html })
  if (!result.accepted?.length) throw new Error('Pickup reminder email was not accepted')
  await EmailMessage.findOneAndUpdate(
    { order: order._id, kind: 'pickup-reminder' },
    { $setOnInsert: {
      user: user._id,
      from: SMTP_FROM || SMTP_USER,
      to: user.email,
      subject,
      text,
      html,
      delivery: 'sent',
    } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  )
  return 'sent'
}

export async function sendDuePickupReminders(now = new Date()) {
  const horizon = new Date(now.getTime() + 60 * 60 * 1000)
  const due = await Order.find({
    status: { $in: ['active', 'confirmed'] }, pickupAt: { $gt: now, $lte: horizon }, reminderSentAt: null,
  }).populate('customer', 'name email emailRemindersEnabled').populate('partner', 'businessName').populate('items.listing', 'itemName').populate('listing', 'itemName').limit(100)

  for (const order of due) {
    // Leave the reminder pending while disabled. If the customer enables email
    // reminders before pickup, a later worker tick can still deliver it.
    if (!order.customer?.emailRemindersEnabled) continue
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, reminderSentAt: null, status: { $in: ['active', 'confirmed'] } },
      { $set: { reminderSentAt: now } }, { returnDocument: 'after' },
    )
    if (!claimed) continue

    const itemNames = (order.items?.length ? order.items.map((item) => item.listing?.itemName).filter(Boolean) : [order.listing?.itemName].filter(Boolean)).join(', ') || 'Your reserved food'
    let emailStatus = 'failed'
    try {
      emailStatus = await sendPickupReminderEmail({ user: order.customer, order, shopName: order.partner?.businessName || 'SaveBite partner', itemNames })
    } catch (error) {
      console.error(`Pickup reminder email failed for order ${order._id}:`, error.message)
    }
    order.reminderEmailStatus = emailStatus
    await order.save()
    await createNotification({
      userId: order.customer._id,
      type: 'reminder',
      title: 'Pickup reminder',
      message: `${itemNames} at ${order.partner?.businessName || 'your shop'} is scheduled for ${new Date(order.pickupAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })}. Pickup code: ${order.pickupCode}.`,
    })
  }
}

export async function startPickupReminderWorker() {
  const run = () => sendDuePickupReminders().catch((error) => console.error('Could not send pickup reminders', error))
  await run()
  const timer = setInterval(run, 60_000)
  timer.unref()
  return timer
}

