import { hasActivePlus } from '../services/subscription.js'
import { HttpError } from '../utils/httpError.js'

export function requireActivePlus(req, res, next) {
  if (!req.user) {
    return next(new HttpError(401, 'Authentication required'))
  }

  if (req.user.role !== 'customer' || !hasActivePlus(req.user)) {
    return next(
      new HttpError(
        403,
        'An active SaveBite Plus subscription is required to access this feature.',
      ),
    )
  }

  next()
}