import { Notification } from '../models/Notification.js'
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
