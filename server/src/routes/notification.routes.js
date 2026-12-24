//Email-bell BE (SK)

import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { listNotifications, markAllNotificationsRead, markNotificationRead, getEmailReminderPreference, updateEmailReminderPreference, listEmailMessages, createTestEmailPreview } from '../controllers/notification.controller.js'

const router = Router()
router.use(requireAuth)
//Change access or add an endpoint
// Partners (new reservations, cancellations, application result) and admins (fraud flags, M3.4) get the bell too
router.get('/', requireRole('customer', 'partner', 'admin'), listNotifications)
router.patch('/read-all', requireRole('customer', 'partner', 'admin'), markAllNotificationsRead)
router.patch('/:id/read', requireRole('customer', 'partner', 'admin'), markNotificationRead)
router.get('/emails', requireRole('customer', 'partner'), listEmailMessages)
router.use(requireRole('customer'))
router.get('/preferences', getEmailReminderPreference)
router.patch('/preferences', updateEmailReminderPreference)
router.post('/emails/test', createTestEmailPreview)

export default router
