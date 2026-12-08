import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import {
  cancelCustomerOrder,
  changeCustomerPassword,
  listCustomerOrders,
  submitOrderReview,
  updateCustomerProfile,
} from '../controllers/customer.controller.js'
import { cancelOrderSchema, reviewSchema } from '../validation/order.schemas.js'
import { changePasswordSchema, customerProfileSchema } from '../validation/customer.schemas.js'

const router = Router()

router.use(requireAuth, requireRole('customer'))

router.put('/profile', validate(customerProfileSchema), updateCustomerProfile)
router.put('/password', validate(changePasswordSchema), changeCustomerPassword)
router.get('/orders', listCustomerOrders)
router.patch('/orders/:id/cancel', validate(cancelOrderSchema), cancelCustomerOrder)
router.post('/orders/:id/review', validate(reviewSchema), submitOrderReview)

export default router
