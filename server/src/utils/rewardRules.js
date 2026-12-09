// Reward-point rules (M3.3). Pure functions, no database access.

export const POINTS_PER_PICKUP = 10
export const BONUS_POINTS = 20
export const BONUS_PICKUPS = 3 // completed pickups needed for the bonus...
export const BONUS_WINDOW_DAYS = 7 // ...within this many days
export const BONUS_WINDOW_MS = BONUS_WINDOW_DAYS * 24 * 60 * 60 * 1000
export const REDEEM_STEP = 100 // points are converted in multiples of this

const roundMoney = (value) => Math.round(value * 100) / 100

// ৳ value of a voucher. `takaPer100Points` is the admin's setting (e.g. 10 means 100 points = 10 ৳).
export function voucherValue(points, takaPer100Points) {
  return roundMoney((points / REDEEM_STEP) * takaPer100Points)
}

// Why a conversion is refused, or null when it is allowed.
export function redeemProblem(points, balance, takaPer100Points) {
  if (!Number.isInteger(points) || points < REDEEM_STEP || points % REDEEM_STEP !== 0) {
    return `Convert points in multiples of ${REDEEM_STEP}`
  }
  if (points > balance) return 'You do not have enough points'
  if (!(takaPer100Points > 0)) return 'Vouchers are not available right now'
  return null
}

// The pickups that count toward the next bonus: made after the last bonus and inside the 7-day window.
export function pickupsTowardBonus(pickupDates, lastBonusAt, now = new Date()) {
  const windowStart = now.getTime() - BONUS_WINDOW_MS
  const afterBonus = lastBonusAt ? new Date(lastBonusAt).getTime() : -Infinity
  return pickupDates.filter((date) => {
    const time = new Date(date).getTime()
    return time > windowStart && time > afterBonus && time <= now.getTime()
  }).length
}

// The bonus repeats: after it is paid, the next three pickups start a new count.
export function bonusDue(pickupDates, lastBonusAt, now = new Date()) {
  return pickupsTowardBonus(pickupDates, lastBonusAt, now) >= BONUS_PICKUPS
}

// Best order for a voucher: the one with the biggest total, so little of the voucher goes to waste.
export function pickVoucherTarget(orders) {
  return orders.reduce((best, order) => (!best || order.totalPrice > best.totalPrice ? order : best), null)
}

export function voucherDiscountFor(voucherValueTaka, orderTotal) {
  return roundMoney(Math.min(voucherValueTaka, orderTotal))
}
