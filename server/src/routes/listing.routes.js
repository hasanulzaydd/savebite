import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate, validateQuery } from '../middleware/validate.js'
import { createCartReservation, createReservation, listAvailableListings } from '../controllers/listing.controller.js'
import { cartReservationSchema, listingSearchSchema, reservationSchema } from '../validation/listing.schemas.js'

const router = Router()

router.use(requireAuth, requireRole('customer'))

router.get('/', validateQuery(listingSearchSchema), listAvailableListings)
router.post('/reservations', validate(cartReservationSchema), createCartReservation)
router.post('/:id/reservations', validate(reservationSchema), createReservation)

export default router
