export function packagingFeeFor(partner, packagingType) {
  if (packagingType === 'bag') return partner.bagFee ?? 0
  if (packagingType === 'foodBox') return partner.foodBoxFee ?? 0
  return 0
}

export function totalPackagingFee(items) {
  return Math.round(items.reduce((total, item) => total + item.packagingFee, 0) * 100) / 100
}
