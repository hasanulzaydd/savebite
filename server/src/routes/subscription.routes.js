import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'

import {
  getSubscriptionPlans,
  getMySubscription,
  createSubscriptionPayment,
  confirmSubscriptionPayment,
  cancelSubscriptionPayment,
  getSubscriptionPaymentHistory,
} from '../controllers/subscription.controller.js'

import {
  createSubscriptionSchema,
  executeSubscriptionPaymentSchema,
} from '../validation/subscription.schemas.js'

const router = Router()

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

router.post(
  '/cancel',
  validate(executeSubscriptionPaymentSchema),
  cancelSubscriptionPayment,
)

router.get('/history', getSubscriptionPaymentHistory)

export default router