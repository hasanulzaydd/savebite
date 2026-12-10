export function hasActivePlus(user, now = new Date()) {
  if (!user || user.plan !== 'plus') {
    return false
  }

  const expiresAt = user.subscription?.expiresAt

  if (!expiresAt) {
    return false
  }

  return new Date(expiresAt).getTime() > now.getTime()
}

export function getSubscriptionPrice(settings, billingCycle) {
  switch (billingCycle) {
    case 'monthly':
      return settings.plusPriceMonthly

    case 'yearly':
      return settings.plusPriceYearly

    default:
      throw new Error('Invalid billing cycle')
  }
}
export const EARLY_ACCESS_MINUTES = 15

export const EARLY_ACCESS_MS = EARLY_ACCESS_MINUTES * 60 * 1000

export function canAccessListing(user, listing, now = new Date()) {
  if (hasActivePlus(user, now)) return true

  if (!listing.createdAt) return true

  const publicAccessAt =
    new Date(listing.createdAt).getTime() + EARLY_ACCESS_MS

  return now.getTime() >= publicAccessAt
}