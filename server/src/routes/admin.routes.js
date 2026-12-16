import { Router } from 'express'
import { validate } from '../middleware/validate.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { rejectSchema } from '../validation/auth.schemas.js'
import { settingsSchema } from '../validation/admin.schemas.js'
import {
  listApplications,
  getApplication,
  approveApplication,
  rejectApplication,
  getSettingsHandler,
  updateSettings,
  getStats,
  listPartnerLocations,
} from '../controllers/admin.controller.js'

import {
  completeRefund, getQualityReport, liftSuspension, listQualityReports, listSuspendedPartners, reviewReport,
} from '../controllers/qualityReport.controller.js'
import {
  confirmRefundSchema, liftSuspensionSchema, reportDecisionSchema,
} from '../validation/qualityReport.schemas.js'

const router = Router()

router.use(requireAuth, requireRole('admin'))

router.get('/partners', listApplications)
router.get('/partner-locations', listPartnerLocations)
router.get('/partners/:id', getApplication)
router.patch('/partners/:id/approve', approveApplication)
router.patch('/partners/:id/reject', validate(rejectSchema), rejectApplication)

router.get('/stats', getStats)

router.get('/settings', getSettingsHandler)
router.put('/settings', validate(settingsSchema), updateSettings)

router.get('/quality-reports', listQualityReports)
router.get('/quality-reports/:id', getQualityReport)
router.patch('/quality-reports/:id/decision', validate(reportDecisionSchema), reviewReport)
router.patch('/quality-reports/:id/refund', validate(confirmRefundSchema), completeRefund)
router.get('/suspended-partners', listSuspendedPartners)
router.patch('/partners/:id/lift-suspension', validate(liftSuspensionSchema), liftSuspension)

export default router
