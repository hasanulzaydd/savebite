import { FraudFlag } from '../models/FraudFlag.js'
import { Order } from '../models/Order.js'
import { User } from '../models/User.js'
import { getSettings } from '../models/Settings.js'
import { createNotification } from './notifications.js'

export const FRAUD_WINDOW_DAYS = 30

// Counts the customer's no-shows (by pickup time) and cancellations (by cancel time)
// in the last 30 days (since the last admin review) and raises a flag for the admins when either reaches its limit.
// Returns the new flag, or null when nothing was raised.
export async function checkCustomerForFraud(customerId, now = new Date()) {
  // Events an admin already reviewed (dismissed or blocked flag) don't count again.
  const lastReviewed = await FraudFlag.findOne({ user: customerId, status: { $ne: 'open' } }).sort({ reviewedAt: -1 }).select('reviewedAt').lean()
  const windowStart = new Date(now.getTime() - FRAUD_WINDOW_DAYS * 24 * 60 * 60 * 1000)
  const since = lastReviewed?.reviewedAt > windowStart ? lastReviewed.reviewedAt : windowStart
  const [settings, noShowCount, cancellationCount] = await Promise.all([
    getSettings(),
    Order.countDocuments({ customer: customerId, status: 'noShow', pickupAt: { $gte: since } }),
    Order.countDocuments({ customer: customerId, status: 'cancelled', cancelledAt: { $gte: since }, cancelledByAdmin: { $ne: true } }),
  ])
  const { fraudNoShowLimit, fraudCancellationLimit } = settings
  const reasons = []
  if (noShowCount >= fraudNoShowLimit) reasons.push('noShows')
  if (cancellationCount >= fraudCancellationLimit) reasons.push('cancellations')
  if (!reasons.length) return null

  const customer = await User.findById(customerId).select('status')
  if (!customer || customer.status === 'blocked') return null
  if (await FraudFlag.exists({ user: customerId, status: 'open' })) return null

  let flag
  try {
    flag = await FraudFlag.create({
      user: customerId, reasons, noShowCount, cancellationCount,
      noShowLimit: fraudNoShowLimit, cancellationLimit: fraudCancellationLimit, windowDays: FRAUD_WINDOW_DAYS,
    })
  } catch (error) {
    if (error.code === 11000) return null // another request raised it first
    throw error
  }

  const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean()
  await Promise.all(admins.map((admin) => createNotification({
    userId: admin._id,
    type: 'fraud',
    title: 'Account flagged for review',
    message: flagSummary(flag),
    href: '/admin/fraud',
  })))
  return flag
}

export function flagSummary(flag) {
  const parts = []
  if (flag.reasons.includes('noShows')) parts.push(`${flag.noShowCount} no-shows`)
  if (flag.reasons.includes('cancellations')) parts.push(`${flag.cancellationCount} cancellations`)
  return `${parts.join(' and ')} in ${flag.windowDays} days`
}

// Called after an order event: a failed check must not undo the customer's or partner's action.
export function runFraudCheck(customerId) {
  return checkCustomerForFraud(customerId).catch((error) => console.error('Could not run the fraud check', error))
}
