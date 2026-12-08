export const REVIEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

export function getReviewEligibility(order, now = new Date()) {
  const reviewWindowEndsAt = new Date(new Date(order.pickupAt).getTime() + REVIEW_WINDOW_MS)
  const canReview = order.status === 'completed'
    && order.rating == null
    && new Date(order.pickupAt) <= now
    && now <= reviewWindowEndsAt

  return { canReview, reviewWindowEndsAt }
}
