// When the pickup window of an order closes: the earliest end among its listings.
// Expects `order.items.listing` / `order.listing` populated with `pickupEnd`.
export function orderWindowEnd(order) {
  const listings = order.items?.length ? order.items.map((item) => item.listing) : [order.listing]
  const ends = listings.map((listing) => listing?.pickupEnd).filter(Boolean).map((value) => new Date(value))
  return ends.length ? new Date(Math.min(...ends)) : null
}

export function orderItemNames(order) {
  const lines = order.items?.length
    ? order.items.map((item) => ({ name: item.listing?.itemName, quantity: item.quantity }))
    : [{ name: order.listing?.itemName, quantity: order.quantity }]
  return lines.filter((line) => line.name).map((line) => `${line.quantity} × ${line.name}`).join(', ') || 'Your reserved food'
}
