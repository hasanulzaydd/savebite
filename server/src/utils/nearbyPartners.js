import { normalizePartnerLocation } from './partnerLocation.js'

export function summarizeMapPartners(approvedPartners, listings) {
  const partners = new Map(approvedPartners.map((partner) => {
    const id = String(partner._id)
    return [id, {
      id,
      businessName: partner.businessName,
      businessType: partner.businessType,
      photoUrl: partner.photoUrl,
      area: partner.area,
      address: partner.address,
      location: normalizePartnerLocation(partner.location),
      availableListingsCount: 0,
      nearestPickupEnd: null,
    }]
  }))

  for (const listing of listings) {
    const summary = partners.get(String(listing.partner._id))
    if (!summary) continue

    summary.availableListingsCount += 1
    if (!summary.nearestPickupEnd || new Date(listing.pickupEnd) < new Date(summary.nearestPickupEnd)) {
      summary.nearestPickupEnd = listing.pickupEnd
    }
  }

  return [...partners.values()]
}
