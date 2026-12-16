import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { getReportPhoto } from '../controllers/qualityReport.controller.js'

const router = Router()
router.get('/:id/photo', requireAuth, getReportPhoto)

export default router
