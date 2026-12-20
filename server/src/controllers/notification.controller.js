//Email-bell BE (SK)


import { Notification } from '../models/Notification.js'
import { EmailMessage } from '../models/EmailMessage.js'
import { Order } from '../models/Order.js'
import { buildPickupReminderEmail, createNotification } from '../services/notifications.js'
import { HttpError } from '../utils/httpError.js'

export async function listNotifications(req, res) {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).lean(),
    Notification.countDocuments({ user: req.user._id, readAt: null }),
  ])
  res.json({ notifications: notifications.map(({ _id, type, title, message, href, readAt, createdAt }) => ({ id: _id, type, title, message, href, readAt, createdAt })), unreadCount })
}

export async function markNotificationRead(req, res) {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id, readAt: null },
    { $set: { readAt: new Date() } }, { returnDocument: 'after' },
  )
  if (!notification && !await Notification.exists({ _id: req.params.id, user: req.user._id })) throw new HttpError(404, 'Notification not found')
  const readAt = notification?.readAt || (await Notification.findById(req.params.id)).readAt
  res.json({ success: true, readAt })
}

export async function markAllNotificationsRead(req, res) {
  const result = await Notification.updateMany({ user: req.user._id, readAt: null }, { $set: { readAt: new Date() } })
  res.json({ success: true, modifiedCount: result.modifiedCount })
}

export async function updateEmailReminderPreference(req, res) {
  if (typeof req.body.enabled !== 'boolean') throw new HttpError(400, 'enabled must be true or false')
  req.user.emailRemindersEnabled = req.body.enabled
  await req.user.save()
  res.json({ emailRemindersEnabled: req.user.emailRemindersEnabled })
}

export async function getEmailReminderPreference(req, res) {
  res.json({ emailRemindersEnabled: req.user.emailRemindersEnabled ?? true })
}

export async function listEmailMessages(req, res) {
  // Hide legacy synthetic demo previews (no linked order) without deleting them.
  const messages = await EmailMessage.find({ user: req.user._id, $or: [{ kind: { $ne: 'test' } }, { order: { $exists: true, $ne: null } }] })
    .select('from to subject text html delivery kind order createdAt')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean()
  res.json({ messages: messages.map(({ _id, ...message }) => ({ id: _id, ...message })) })
}

export async function createTestEmailPreview(req, res) {
  const smtpConfigured = process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER && process.env.SMTP_PASS
  if (process.env.NODE_ENV === 'production' || smtpConfigured) {
    throw new HttpError(404, 'Test email previews are available only in local simulation mode')
  }

  const order = await Order.findOne({
    customer: req.user._id,
    status: { $in: ['active', 'confirmed'] },
    pickupAt: { $gt: new Date() },
  }).sort({ pickupAt: 1 }).populate('partner', 'businessName').populate('items.listing', 'itemName').populate('listing', 'itemName').lean()
  if (!order) throw new HttpError(409, 'No upcoming reservation found. Reserve food with a future pickup time, then try again.')

  const itemNames = (order.items?.length
    ? order.items.map((item) => item.listing?.itemName).filter(Boolean)
    : [order.listing?.itemName].filter(Boolean)).join(', ') || 'Your reserved food'
  const shopName = order.partner?.businessName || 'SaveBite partner'
  const { subject, text, html } = buildPickupReminderEmail({ user: req.user, order, shopName, itemNames })
  const message = await EmailMessage.create({
    user: req.user._id,
    order: order._id,
    kind: 'test',
    from: 'SaveBite <no-reply@savebite.local>',
    to: req.user.email,
    subject,
    text,
    html,
    delivery: 'simulated',
  })
  await createNotification({
    userId: req.user._id,
    type: 'reminder',
    title: 'Pickup reminder',
    message: `${itemNames} at ${shopName} is scheduled for ${new Date(order.pickupAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })}. Pickup code: ${order.pickupCode}. Email preview saved in your inbox; no external email was sent.`,
  })
  res.status(201).json({
    message: 'Reminder preview created from your upcoming reservation. Check the bell and Email inbox; no external email was sent.',
    email: { id: message._id, from: message.from, to: message.to, subject: message.subject, text: message.text, html: message.html, delivery: message.delivery, createdAt: message.createdAt },
  })
}
