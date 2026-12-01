import { Router } from 'express'
import { validate } from '../middleware/validate.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { resubmitPartnerSchema } from '../validation/auth.schemas.js'
import { getApplication, resubmitApplication } from '../controllers/partner.controller.js'

const router = Router()

router.use(requireAuth, requireRole('partner'))

router.get('/application', getApplication)
router.put('/application', validate(resubmitPartnerSchema), resubmitApplication)

// Listing routes (Module 1) will sit here behind requireApprovedPartner.

export default router
