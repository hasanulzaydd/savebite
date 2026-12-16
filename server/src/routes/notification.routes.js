import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { listNotifications, markAllNotificationsRead, markNotificationRead, getEmailReminderPreference, updateEmailReminderPreference, listEmailMessages, createTestEmailPreview } from '../controllers/notification.controller.js'

const router = Router()
router.use(requireAuth)
// Admins get the bell too, for fraud flags (M3.4)
router.get('/', requireRole('customer', 'admin'), listNotifications)
router.patch('/read-all', requireRole('customer', 'admin'), markAllNotificationsRead)
router.patch('/:id/read', requireRole('customer', 'admin'), markNotificationRead)
router.use(requireRole('customer'))
router.get('/preferences', getEmailReminderPreference)
router.patch('/preferences', updateEmailReminderPreference)
router.get('/emails', listEmailMessages)
router.post('/emails/test', createTestEmailPreview)

export default router
