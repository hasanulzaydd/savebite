export function orderPickupSlotEnd(order, listing) {
  if (!order?.pickupAt || !listing?.pickupEnd) return null

  const pickupAt = new Date(order.pickupAt).getTime()
  const listingPickupEnd = new Date(listing.pickupEnd).getTime()
  const slotMinutes = listing.pickupSlotMinutes ?? 15
  if (!Number.isFinite(pickupAt) || !Number.isFinite(listingPickupEnd)) return null

  return new Date(Math.min(pickupAt + slotMinutes * 60 * 1000, listingPickupEnd))
}

export function hasPickupSlotEnded(order, listing, now = new Date()) {
  const slotEnd = orderPickupSlotEnd(order, listing)
  return Boolean(slotEnd && now >= slotEnd)
}
