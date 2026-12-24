//Rewards points BE (SK)


export const REWARD_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

export function shouldAwardWeeklyBonus(completedPickupCount, lastBonusAt, now) {
  if (completedPickupCount < 3) return false
  if (!lastBonusAt) return true
  return new Date(lastBonusAt).getTime() < now.getTime() - REWARD_WINDOW_MS
}
//	Calculates voucher value from points  	Change the conversion formula
export function voucherValueForPoints(points, takaPer100Points) {
  return Math.round((points * takaPer100Points / 100) * 100) / 100
}
