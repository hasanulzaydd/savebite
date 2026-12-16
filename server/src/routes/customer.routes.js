import { Router, json } from 'express'
import { getMyAnalytics } from '../controllers/analytics.controller.js'
import { createQualityReport, getQualityReport, listQualityReports } from '../controllers/qualityReport.controller.js'
import { createQualityReportSchema } from '../validation/qualityReport.schemas.js'
import { HttpError } from '../utils/httpError.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import {
  cancelCustomerOrder,
  changeCustomerPassword,
  convertRewardPoints,
  getCustomerRewards,
  listCustomerOrders,
  submitOrderReview,
  updateCustomerProfile,
} from '../controllers/customer.controller.js'
import { cancelOrderSchema, reviewSchema, rewardConversionSchema } from '../validation/order.schemas.js'
import { changePasswordSchema, customerProfileSchema } from '../validation/customer.schemas.js'

export const reportUploads = Router()
const parsePhoto = json({ limit: '3mb' })
reportUploads.post('/orders/:id/quality-report', requireAuth, requireRole('customer'),
  (req, res, next) => parsePhoto(req, res, error => {
    if (!error) return next()
    if (error.status === 413) return next(new HttpError(413, 'Choose a photo up to 2 MB'))
    next(new HttpError(400, 'Invalid report upload'))
  }),
  validate(createQualityReportSchema), createQualityReport,
)

const router = Router()

router.use(requireAuth, requireRole('customer'))

router.put('/profile', validate(customerProfileSchema), updateCustomerProfile)
router.put('/password', validate(changePasswordSchema), changeCustomerPassword)
router.get('/analytics', getMyAnalytics)
router.get('/orders', listCustomerOrders)
router.patch('/orders/:id/cancel', validate(cancelOrderSchema), cancelCustomerOrder)
router.post('/orders/:id/review', validate(reviewSchema), submitOrderReview)
router.get('/rewards', getCustomerRewards)
router.post('/rewards/vouchers', validate(rewardConversionSchema), convertRewardPoints)

router.get('/quality-reports', listQualityReports)
router.get('/quality-reports/:id', getQualityReport)

export default router
