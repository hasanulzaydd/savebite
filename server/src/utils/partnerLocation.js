const EARTH_RADIUS_KM = 6371

export function normalizePartnerLocation(location) {
  if (
    !Number.isFinite(location?.lat) ||
    !Number.isFinite(location?.lng) ||
    location.lat < -90 ||
    location.lat > 90 ||
    location.lng < -180 ||
    location.lng > 180
  ) return null
  return { lat: location.lat, lng: location.lng }
}

export function distanceBetweenLocationsInKm(from, to) {
  const radians = (degrees) => degrees * Math.PI / 180
  const latitudeDelta = radians(to.lat - from.lat)
  const longitudeDelta = radians(to.lng - from.lng)
  const haversine = Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) *
    Math.sin(longitudeDelta / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
}

export function partnerLocationQueryForRadius(center, radiusKm) {
  const latitude = center.lat * Math.PI / 180
  const angularRadius = radiusKm / EARTH_RADIUS_KM
  const latitudeDelta = angularRadius * 180 / Math.PI
  const minLatitude = Math.max(-90, center.lat - latitudeDelta)
  const maxLatitude = Math.min(90, center.lat + latitudeDelta)
  const longitudeRatio = Math.sin(angularRadius) / Math.cos(latitude)
  const longitudeDelta = Math.abs(longitudeRatio) >= 1
    ? 180
    : Math.asin(Math.abs(longitudeRatio)) * 180 / Math.PI
  const minLongitude = center.lng - longitudeDelta
  const maxLongitude = center.lng + longitudeDelta
  let longitudeRanges

  if (longitudeDelta >= 180) {
    longitudeRanges = [[-180, 180]]
  } else if (minLongitude < -180) {
    longitudeRanges = [[minLongitude + 360, 180], [-180, maxLongitude]]
  } else if (maxLongitude > 180) {
    longitudeRanges = [[minLongitude, 180], [-180, maxLongitude - 360]]
  } else {
    longitudeRanges = [[minLongitude, maxLongitude]]
  }

  const filter = {
    'location.lat': { $gte: minLatitude, $lte: maxLatitude },
  }
  if (longitudeRanges.length === 1) {
    filter['location.lng'] = { $gte: longitudeRanges[0][0], $lte: longitudeRanges[0][1] }
  } else {
    filter.$or = longitudeRanges.map(([min, max]) => ({
      'location.lng': { $gte: min, $lte: max },
    }))
  }
  return filter
}

export function isLocationWithinRadius(center, location, radiusKm) {
  const normalized = normalizePartnerLocation(location)
  return normalized !== null && distanceBetweenLocationsInKm(center, normalized) <= radiusKm
}
