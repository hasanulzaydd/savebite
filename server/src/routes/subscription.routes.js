import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate, validateQuery } from '../middleware/validate.js'

import {
  getSubscriptionPlans,
  getMySubscription,
  createSubscriptionPayment,
  confirmSubscriptionPayment,
  bkashCallback,
  getSubscriptionPaymentHistory,
} from '../controllers/subscription.controller.js'

import {
  bkashCallbackSchema,
  createSubscriptionSchema,
  executeSubscriptionPaymentSchema,
} from '../validation/subscription.schemas.js'

const router = Router()

router.get('/bkash/callback', validateQuery(bkashCallbackSchema), bkashCallback)

router.use(requireAuth, requireRole('customer'))

router.get('/plans', getSubscriptionPlans)

router.get('/me', getMySubscription)

router.post(
  '/create',
  validate(createSubscriptionSchema),
  createSubscriptionPayment,
)

router.post(
  '/execute',
  validate(executeSubscriptionPaymentSchema),
  confirmSubscriptionPayment,
)

router.get('/history', getSubscriptionPaymentHistory)

export default router
