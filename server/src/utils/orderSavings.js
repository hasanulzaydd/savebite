export function calculateOrderSavings(items) {
  const savings = items.reduce((total, item) => {
    const originalUnitPrice = item.originalUnitPrice ?? item.listing?.originalPrice ?? item.unitPrice
    return total + Math.max(0, originalUnitPrice - item.unitPrice) * item.quantity
  }, 0)
  return Math.round(savings * 100) / 100
}
