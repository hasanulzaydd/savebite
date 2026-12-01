import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { validate } from '../middleware/validate.js'
import { requireAuth } from '../middleware/auth.js'
import { registerCustomerSchema, registerPartnerSchema, loginSchema } from '../validation/auth.schemas.js'
import { registerCustomer, registerPartner, login, me } from '../controllers/auth.controller.js'

const router = Router()

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many attempts, please try again in a few minutes' },
})

router.post('/register', authLimiter, validate(registerCustomerSchema), registerCustomer)
router.post('/register/partner', authLimiter, validate(registerPartnerSchema), registerPartner)
router.post('/login', authLimiter, validate(loginSchema), login)
router.get('/me', requireAuth, me)

export default router
