import nodemailer from 'nodemailer'
import { Notification } from '../models/Notification.js'
import { Order } from '../models/Order.js'

export async function createNotification({ userId, type = 'order', title, message, href }) {
  return Notification.create({ user: userId, type, title, message, href })
}

export async function sendPickupReminderEmail({ user, order, shopName, itemNames }) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env
  const pickup = new Date(order.pickupAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })
  const text = `Hello ${user.name},\n\nA reminder about your SaveBite pickup.\n\n${itemNames}\nShop: ${shopName}\nPickup time: ${pickup}\nPickup code: ${order.pickupCode}\n\nPlease show your pickup code at the shop.\n\nThe SaveBite Team`

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    console.info(`[email prototype] Pickup reminder for ${user.email}:\n${text}`)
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
  const result = await transporter.sendMail({ from: SMTP_FROM || SMTP_USER, to: user.email, subject: 'SaveBite pickup reminder', text })
  if (!result.accepted?.length) throw new Error('Pickup reminder email was not accepted')
  return 'sent'
}

export async function sendDuePickupReminders(now = new Date()) {
  const horizon = new Date(now.getTime() + 60 * 60 * 1000)
  const due = await Order.find({
    status: { $in: ['active', 'confirmed'] }, pickupAt: { $gt: now, $lte: horizon }, reminderSentAt: null,
  }).populate('customer', 'name email emailRemindersEnabled').populate('partner', 'businessName').populate('items.listing', 'itemName').populate('listing', 'itemName').limit(100)

  for (const order of due) {
    if (!order.customer?.emailRemindersEnabled) {
      order.reminderSentAt = now
      order.reminderEmailStatus = 'simulated'
      await order.save()
      continue
    }
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, reminderSentAt: null, status: { $in: ['active', 'confirmed'] } },
      { $set: { reminderSentAt: now } }, { new: true },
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

