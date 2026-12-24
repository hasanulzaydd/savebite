//order History BE (SK)


// Rules for the customer "Order History & Cancellation" feature (M2.3). Pure functions, no database access.

// A reservation can be cancelled up to one hour before its pickup window starts.
export const CANCEL_CUTOFF_MS = 60 * 60 * 1000   //change cutoff time

// Statuses a customer can still cancel: waiting for the partner, or already confirmed.
export const CANCELLABLE_STATUSES = ['active', 'confirmed']

// The four groups shown on the Your orders page.
// A partner-rejected reservation is shown with the cancelled ones (it never became a pickup).
const GROUP_BY_STATUS = {
  active: 'active',
  confirmed: 'active',
  completed: 'completed',
  noShow: 'missed',
  cancelled: 'cancelled',
  rejected: 'cancelled',
}

export function orderGroup(status) {
  return GROUP_BY_STATUS[status] || 'active'
}

export function cancelDeadline(order) {
  return new Date(new Date(order.pickupAt).getTime() - CANCEL_CUTOFF_MS)
}

export function getCancellationEligibility(order, now = new Date()) {
  const deadline = cancelDeadline(order)
  const canCancel = CANCELLABLE_STATUSES.includes(order.status) && now.getTime() <= deadline.getTime()
  return { canCancel, cancelDeadline: deadline }
}

// Why a cancel request is refused, or null when it is allowed.
export function cancellationBlockReason(order, now = new Date()) {
  if (!CANCELLABLE_STATUSES.includes(order.status)) return 'Only active reservations can be cancelled'
  if (now.getTime() > cancelDeadline(order).getTime()) {
    return 'Reservations can only be cancelled up to 1 hour before pickup starts'
  }
  return null
}

// One entry per food line, for both multi-item orders and legacy single-listing orders.
export function orderLines(order) {
  const source = order.items?.length
    ? order.items
    : [{ listing: order.listing, quantity: order.quantity, unitPrice: order.unitPrice }]
  return source.map((item) => ({
    listingId: String(item.listing?._id ?? item.listing),
    itemName: item.listing?.itemName || 'Food item',
    quantity: item.quantity,
    unitPrice: item.unitPrice,
  }))
}
