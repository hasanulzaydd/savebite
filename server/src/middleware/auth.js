import { User } from '../models/User.js'
import { Partner } from '../models/Partner.js'
import { verifyToken } from '../utils/token.js'
import { HttpError } from '../utils/httpError.js'

// Loads the logged-in user from the Bearer token into req.user.
export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || ''
    const [scheme, token] = header.split(' ')
    if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Please log in')

    let payload
    try {
      payload = verifyToken(token)
    } catch {
      throw new HttpError(401, 'Your session has expired, please log in again')
    }

    const user = await User.findById(payload.sub)
    if (!user) throw new HttpError(401, 'Account no longer exists')
    if (user.status === 'blocked') throw new HttpError(403, 'This account has been blocked')

    req.user = user
    next()
  } catch (err) {
    next(err)
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return next(new HttpError(403, 'You do not have access to this page'))
    }
    next()
  }
}

// For partner-only actions such as posting listings: the partner must be approved.
export async function requireApprovedPartner(req, res, next) {
  try {
    if (req.user?.role !== 'partner') throw new HttpError(403, 'Only food partners can do this')
    const partner = await Partner.findOne({ user: req.user._id })
    if (!partner || partner.approvalStatus !== 'approved') {
      throw new HttpError(403, 'Your partner application has not been approved yet')
    }
    req.partner = partner
    next()
  } catch (err) {
    next(err)
  }
}
