//Email-bell BE (SK)

import { EmailMessage } from '../models/EmailMessage.js'
import { Notification } from '../models/Notification.js'
import { Order } from '../models/Order.js'
import { Listing } from '../models/Listing.js'
import { sendMail } from './mailer.js'
import { orderWindowEnd } from '../utils/orderWindow.js'

// The reminder goes out this long before the pickup window closes.
export const REMINDER_LEAD_MS = 30 * 60 * 1000

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character])
}
//	Change notification creation behavio
export async function createNotification({ userId, type = 'order', title, message, href }) {
  return Notification.create({ user: userId, type, title, message, href })
}

export function buildPickupReminderEmail({ user, order, shopName, itemNames, windowEnd }) {
  const pickup = new Date(order.pickupAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' })
  const closes = windowEnd ? new Date(windowEnd).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' }) : null
  const subject = windowEnd ? 'Reminder: your SaveBite pickup window closes soon' : 'Reminder: your SaveBite pickup is coming up'
  const text = `Hello ${user.name},\n\nA reminder about your SaveBite pickup.\n\n${itemNames}\nShop: ${shopName}\nPickup time: ${pickup}\n${closes ? `Pickup window closes: ${closes}\n` : ''}Pickup code: ${order.pickupCode}\n\nPlease show your pickup code at the shop.\n\nThe SaveBite Team`
  const html = `<div style="background:#f5f2e9;padding:32px 16px;font-family:Arial,sans-serif;color:#171717"><div style="max-width:560px;margin:auto;background:#fffdf7;border-radius:16px;overflow:hidden"><div style="background:#171717;color:white;padding:22px 28px;font-size:22px;font-weight:bold">SaveBite</div><div style="padding:28px"><p style="color:#555">Hello ${escapeHtml(user.name)},</p><h1 style="font-size:22px">${closes ? 'Your pickup window closes soon' : 'Your pickup is coming up'}</h1><p>This is a reminder about the food you reserved.</p><div style="background:#f2eee3;border-radius:12px;padding:18px;margin:22px 0"><p style="margin:0 0 10px"><strong>Items:</strong> ${escapeHtml(itemNames)}</p><p style="margin:0 0 10px"><strong>Shop:</strong> ${escapeHtml(shopName)}</p><p style="margin:0 0 10px"><strong>Pickup time:</strong> ${escapeHtml(pickup)}</p>${closes ? `<p style="margin:0 0 10px"><strong>Pickup window closes:</strong> ${escapeHtml(closes)}</p>` : ''}<p style="margin:0"><strong>Pickup code:</strong> <span style="font-size:20px;letter-spacing:3px;font-weight:bold">${escapeHtml(order.pickupCode)}</span></p></div><p>Please show your pickup code at the shop.</p><p style="color:#777;font-size:13px;margin-top:28px">The SaveBite Team</p></div></div></div>`
  return { subject, text, html, pickup }
}

export async function sendPickupReminderEmail({ user, order, shopName, itemNames, windowEnd }) {
  const { subject, text, html } = buildPickupReminderEmail({ user, order, shopName, itemNames, windowEnd })
  const { delivery, from } = await sendMail({ to: user.email, subject, text, html })
  await EmailMessage.findOneAndUpdate(
    { order: order._id, kind: 'pickup-reminder' },
    { $setOnInsert: { user: user._id, from, to: user.email, subject, text, html, delivery } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  )
  if (delivery === 'simulated') console.info(`[email prototype] Saved pickup reminder preview for ${user.email}`)
  return delivery
}
//Change reminder timing or the order eligibility rule
export async function sendDuePickupReminders(now = new Date()) {
  const horizon = new Date(now.getTime() + REMINDER_LEAD_MS)
  // Reminders go out when a pickup window is within 30 minutes of closing.
  const closing = await Listing.find({ pickupEnd: { $gt: now, $lte: horizon } }).select('_id').lean()
  if (!closing.length) return
  const listingIds = closing.map((listing) => listing._id)
  const due = await Order.find({
    status: { $in: ['active', 'confirmed'] },
    reminderSentAt: null,
    $or: [{ listing: { $in: listingIds } }, { 'items.listing': { $in: listingIds } }],
  }).populate('customer', 'name email emailRemindersEnabled').populate('partner', 'businessName').populate('items.listing', 'itemName pickupEnd').populate('listing', 'itemName pickupEnd').limit(100)

  for (const order of due) {
    const windowEnd = orderWindowEnd(order)
    if (!windowEnd || windowEnd <= now || windowEnd > horizon) continue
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
      emailStatus = await sendPickupReminderEmail({ user: order.customer, order, shopName: order.partner?.businessName || 'SaveBite partner', itemNames, windowEnd })
    } catch (error) {
      console.error(`Pickup reminder email failed for order ${order._id}:`, error.message)
      // Keep failed deliveries eligible for retry on the next worker tick.
      order.reminderSentAt = null
    }
    // `order` was loaded before the atomic claim, so persist the claimed time
    // here on success instead of accidentally overwriting it with the old null.
    if (emailStatus !== 'failed') order.reminderSentAt = now
    order.reminderEmailStatus = emailStatus
    await order.save()
    await createNotification({
      userId: order.customer._id,
      type: 'reminder',
      title: 'Pickup reminder',
      message: `${itemNames} at ${order.partner?.businessName || 'your shop'} closes its pickup window at ${windowEnd.toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })}. Pickup code: ${order.pickupCode}.`,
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

