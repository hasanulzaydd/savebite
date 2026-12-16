import { Notification } from '../models/Notification.js'
import { EmailMessage } from '../models/EmailMessage.js'
import { createNotification } from '../services/notifications.js'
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
    { $set: { readAt: new Date() } }, { new: true },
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
  const messages = await EmailMessage.find({ user: req.user._id })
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

  const pickup = new Date(Date.now() + 30 * 60 * 1000).toLocaleString('en-GB', {
    timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short',
  })
  const subject = '[SaveBite test] Pickup reminder preview'
  const text = `Hello ${req.user.name},\n\nThis is a test of the SaveBite email reminder preview. No email was sent.\n\nItems: Demo meal\nShop: SaveBite Demo Shop\nPickup time: ${pickup}\nPickup code: 123456\n\nThe SaveBite Team`
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character])
  const html = `<div style="background:#f5f2e9;padding:32px 16px;font-family:Arial,sans-serif;color:#171717"><div style="max-width:560px;margin:auto;background:#fffdf7;border-radius:16px;overflow:hidden"><div style="background:#171717;color:white;padding:22px 28px;font-size:22px;font-weight:bold">SaveBite</div><div style="padding:28px"><p style="color:#555">Hello ${escapeHtml(req.user.name)},</p><h1 style="font-size:22px">Your pickup is coming up</h1><p>This is a test reminder preview. No email was sent.</p><div style="background:#f2eee3;border-radius:12px;padding:18px;margin:22px 0"><p><strong>Items:</strong> Demo meal</p><p><strong>Shop:</strong> SaveBite Demo Shop</p><p><strong>Pickup time:</strong> ${escapeHtml(pickup)}</p><p><strong>Pickup code:</strong> <span style="font-size:20px;letter-spacing:3px;font-weight:bold">123456</span></p></div><p style="color:#777;font-size:13px">The SaveBite Team</p></div></div></div>`
  const message = await EmailMessage.create({
    user: req.user._id,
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
    title: 'Pickup reminder (test)',
    message: 'A test reminder was created. Its email preview is available in your Email inbox; no email was sent externally.',
  })
  res.status(201).json({
    message: 'Test reminder created. Check the bell and Email inbox; no email was sent externally.',
    email: { id: message._id, from: message.from, to: message.to, subject: message.subject, text: message.text, html: message.html, delivery: message.delivery, createdAt: message.createdAt },
  })
}
