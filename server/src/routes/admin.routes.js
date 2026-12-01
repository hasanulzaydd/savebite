import { Router } from 'express'
import { validate } from '../middleware/validate.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { rejectSchema } from '../validation/auth.schemas.js'
import {
  listApplications,
  getApplication,
  approveApplication,
  rejectApplication,
} from '../controllers/admin.controller.js'

const router = Router()

router.use(requireAuth, requireRole('admin'))

router.get('/partners', listApplications)
router.get('/partners/:id', getApplication)
router.patch('/partners/:id/approve', approveApplication)
router.patch('/partners/:id/reject', validate(rejectSchema), rejectApplication)

export default router
