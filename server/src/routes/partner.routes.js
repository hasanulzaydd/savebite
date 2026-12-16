import { Router } from 'express'
import { validate, validateQuery } from '../middleware/validate.js'
import { requireAuth, requireRole, requireApprovedPartner } from '../middleware/auth.js'
import { resubmitPartnerSchema } from '../validation/auth.schemas.js'
import { listingSchema, listingStatusSchema, partnerProfileSchema, partnerLocationSchema } from '../validation/listing.schemas.js'
import { analyticsPeriodSchema } from '../validation/analytics.schemas.js'
import { partnerExpenseSchemas } from '../validation/expense.schemas.js'
import { addExpense, changeExpense, getExpenses } from '../controllers/expense.controller.js'
import { partnerOrderStatusSchema } from '../validation/order.schemas.js'
import {
  createListing,
  getApplication,
  getPartnerAnalytics,
  getPartnerProfile,
  listPartnerListings,
  listPartnerOrders,
  listPartnerReviews,
  resubmitApplication,
  updateListing,
  updateListingStatus,
  updatePartnerOrderStatus,
  updatePartnerProfile,
  updatePartnerLocation,
} from '../controllers/partner.controller.js'

import { getQualityReport, listQualityReports, replyToReport } from '../controllers/qualityReport.controller.js'
import { partnerReplySchema } from '../validation/qualityReport.schemas.js'

const router = Router()

router.use(requireAuth, requireRole('partner'))

router.get('/application', getApplication)
router.put('/application', validate(resubmitPartnerSchema), resubmitApplication)
router.put('/location', validate(partnerLocationSchema), updatePartnerLocation)

router.get('/profile', requireApprovedPartner, getPartnerProfile)
router.put('/profile', requireApprovedPartner, validate(partnerProfileSchema), updatePartnerProfile)
router.get('/listings', requireApprovedPartner, listPartnerListings)
router.get('/orders', requireApprovedPartner, listPartnerOrders)
router.get('/reviews', requireApprovedPartner, listPartnerReviews)
router.patch('/orders/:id/status', requireApprovedPartner, validate(partnerOrderStatusSchema), updatePartnerOrderStatus)
router.post('/listings', requireApprovedPartner, validate(listingSchema), createListing)
router.put('/listings/:id', requireApprovedPartner, validate(listingSchema), updateListing)
router.patch('/listings/:id/status', requireApprovedPartner, validate(listingStatusSchema), updateListingStatus)
router.get('/analytics', requireApprovedPartner, validateQuery(analyticsPeriodSchema), getPartnerAnalytics)
router.get('/expenses', requireApprovedPartner, validateQuery(analyticsPeriodSchema), getExpenses)
router.post('/expenses', requireApprovedPartner, validate(partnerExpenseSchemas.create), addExpense)
router.patch('/expenses/:id', requireApprovedPartner, validate(partnerExpenseSchemas.update), changeExpense)

router.get('/quality-reports', listQualityReports)
router.get('/quality-reports/:id', getQualityReport)
router.post('/quality-reports/:id/reply', validate(partnerReplySchema), replyToReport)

export default router
