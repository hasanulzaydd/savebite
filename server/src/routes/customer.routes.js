import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { listCustomerOrders, submitOrderReview } from '../controllers/customer.controller.js'
import { reviewSchema } from '../validation/order.schemas.js'

const router = Router()

router.use(requireAuth, requireRole('customer'))

router.get('/orders', listCustomerOrders)
router.post('/orders/:id/review', validate(reviewSchema), submitOrderReview)

export default router
