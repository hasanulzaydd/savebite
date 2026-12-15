const EARTH_RADIUS_KM = 6371

function hasLocation(location) {
  return Number.isFinite(location?.lat) && Number.isFinite(location?.lng)
}

export function distanceInKm(from, to) {
  const radians = (degrees) => degrees * Math.PI / 180
  const latitudeDelta = radians(to.lat - from.lat)
  const longitudeDelta = radians(to.lng - from.lng)
  const value = Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) *
    Math.sin(longitudeDelta / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
}

export function groupNearbyPartners(partners, center) {
  const located = []
  const unlocated = new Set()

  for (const partner of partners) {
    const id = String(partner.id)
    if (!hasLocation(partner.location)) {
      unlocated.add(id)
      continue
    }

    const distanceKm = distanceInKm(center, partner.location)
    located.push({
      id,
      partner,
      availableListingsCount: partner.availableListingsCount,
      nearestPickupEnd: partner.nearestPickupEnd,
      distanceKm,
    })
  }

  located.sort((a, b) => a.distanceKm - b.distanceKm || a.partner.businessName.localeCompare(b.partner.businessName))

  return { partners: located, unlocatedPartnerCount: unlocated.size }
}
