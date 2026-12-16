import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { listNotifications, markAllNotificationsRead, markNotificationRead, getEmailReminderPreference, updateEmailReminderPreference, listEmailMessages, createTestEmailPreview } from '../controllers/notification.controller.js'

const router = Router()
router.use(requireAuth, requireRole('customer'))
router.get('/', listNotifications)
router.patch('/read-all', markAllNotificationsRead)
router.patch('/:id/read', markNotificationRead)
router.get('/preferences', getEmailReminderPreference)
router.patch('/preferences', updateEmailReminderPreference)
router.get('/emails', listEmailMessages)
router.post('/emails/test', createTestEmailPreview)

export default router
