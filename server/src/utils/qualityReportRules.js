export const REPORT_WINDOW_MS = 24 * 60 * 60 * 1000
export const SUSPENSION_WINDOW_MS = 30 * REPORT_WINDOW_MS
export const SUSPENSION_THRESHOLD = 3

export function canReportOrder(order, now = new Date()) {
  if (order?.status !== 'completed' || !order.completedAt) return false
  const elapsed = now.getTime() - new Date(order.completedAt).getTime()
  return elapsed >= 0 && elapsed < REPORT_WINDOW_MS
}

// Use the amount actually charged, including discounts and fees exactly once.
export function fullRefundAmount(order) {
  const total = order?.totalPrice
  if (!Number.isFinite(total) || total <= 0) return null
  const paisa = Math.round(total * 100)
  return Number.isSafeInteger(paisa) && paisa / 100 === total ? total : null
}

// A review clears the previous strikes without deleting their history.
export function upheldReportFilter(partner, now) {
  const start = now.getTime() - SUSPENSION_WINDOW_MS
  const lifted = partner.suspensionLiftedAt?.getTime() ?? -Infinity
  return {
    partner: partner._id,
    status: 'upheld',
    reviewedAt: { $gt: new Date(Math.max(start, lifted)), $lte: now },
  }
}
