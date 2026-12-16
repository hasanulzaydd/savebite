import { Router } from 'express'
import { validate, validateQuery } from '../middleware/validate.js'
import { analyticsPeriodSchema } from '../validation/analytics.schemas.js'
import { platformExpenseSchemas } from '../validation/expense.schemas.js'
import {
  getBusinessAnalytics,
  getCustomerAnalytics,
  getPlatformAnalytics,
  listAnalyticsCustomers,
  listAnalyticsPartners,
} from '../controllers/analytics.controller.js'
import {
  addExpense, changeExpense, getBusinessExpenses, getExpenses,
} from '../controllers/expense.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { rejectSchema } from '../validation/auth.schemas.js'
import { reviewNoteSchema, settingsSchema } from '../validation/admin.schemas.js'
import {
  blockAccount, blockFlaggedUser, dismissFraudFlag, getFraudFlag, listBlockedUsers, listFraudFlags, unblockAccount,
} from '../controllers/fraud.controller.js'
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

router.get('/analytics', validateQuery(analyticsPeriodSchema), getPlatformAnalytics)
router.get('/analytics/customers', listAnalyticsCustomers)
router.get('/analytics/customers/:id', getCustomerAnalytics)
router.get('/analytics/partners', listAnalyticsPartners)
router.get('/analytics/partners/:id', validateQuery(analyticsPeriodSchema), getBusinessAnalytics)
router.get('/analytics/partners/:id/expenses', validateQuery(analyticsPeriodSchema), getBusinessExpenses)

router.get('/expenses', validateQuery(analyticsPeriodSchema), getExpenses)
router.post('/expenses', validate(platformExpenseSchemas.create), addExpense)
router.patch('/expenses/:id', validate(platformExpenseSchemas.update), changeExpense)

router.get('/settings', getSettingsHandler)
router.put('/settings', validate(settingsSchema), updateSettings)

router.get('/quality-reports', listQualityReports)
router.get('/quality-reports/:id', getQualityReport)
router.patch('/quality-reports/:id/decision', validate(reportDecisionSchema), reviewReport)
router.patch('/quality-reports/:id/refund', validate(confirmRefundSchema), completeRefund)
router.get('/suspended-partners', listSuspendedPartners)

router.get('/fraud-flags', listFraudFlags)
router.get('/fraud-flags/:id', getFraudFlag)
router.patch('/fraud-flags/:id/block', validate(reviewNoteSchema), blockFlaggedUser)
router.patch('/fraud-flags/:id/dismiss', validate(reviewNoteSchema), dismissFraudFlag)
router.get('/blocked-users', listBlockedUsers)
router.patch('/users/:id/block', validate(reviewNoteSchema), blockAccount)
router.patch('/users/:id/unblock', unblockAccount)
router.patch('/partners/:id/lift-suspension', validate(liftSuspensionSchema), liftSuspension)

export default router
