import { PartnerPickupSlot } from '../models/PartnerPickupSlot.js'
import { Order } from '../models/Order.js'
import { PickupSlot } from '../models/PickupSlot.js'
import { scheduledPickupSlotStarts } from '../utils/listingRules.js'
import { hasConfiguredOpeningSchedule } from '../utils/openingSchedule.js'

function idString(value) {
  return String(value && typeof value === 'object' && value._id ? value._id : value)
}

function slotKey(partnerId, startsAt) {
  return `${partnerId}:${new Date(startsAt).toISOString()}`
}

export async function saveListingPickupSlots(listing, session, replace = false, openingSchedule) {
  const slotDurationMs = (listing.pickupSlotMinutes ?? 15) * 60 * 1000
  const now = Date.now()
  const startsAt = hasConfiguredOpeningSchedule(openingSchedule)
    ? scheduledPickupSlotStarts(listing.pickupStart, listing.pickupEnd, openingSchedule, slotDurationMs)
      .filter((time) => time.getTime() + slotDurationMs > now)
    : []
  if (replace) await PickupSlot.deleteMany({ listing: listing._id }, { session })
  if (startsAt.length) {
    await PickupSlot.insertMany(
      startsAt.map((time) => ({
        listing: listing._id,
        startsAt: time,
        capacity: listing.maxCustomersPerSlot,
      })),
      { session },
    )
  }

  await ensurePartnerPickupSlots(listing.partner, startsAt, listing.maxCustomersPerSlot, session)
}

export async function ensurePartnerPickupSlots(partner, startsAt, capacity, session) {
  if (!startsAt.length) return

  const legacyReservations = await Order.aggregate([
    { $match: { partner, pickupAt: { $in: startsAt }, status: { $in: ['active', 'confirmed'] } } },
    { $group: { _id: { startsAt: '$pickupAt', customer: '$customer' } } },
    { $group: { _id: '$_id.startsAt', customers: { $sum: 1 } } },
  ]).session(session)
  const reservedByStart = new Map(
    legacyReservations.map((reservation) => [new Date(reservation._id).toISOString(), reservation.customers]),
  )

  await PartnerPickupSlot.bulkWrite(
    startsAt.map((startsAt) => ({
      updateOne: {
        filter: { partner, startsAt },
        update: {
          $setOnInsert: {
            partner,
            startsAt,
            capacity,
            reservedCount: reservedByStart.get(startsAt.toISOString()) || 0,
          },
        },
        upsert: true,
      },
    })),
    { session },
  )
}

export async function ensurePartnerPickupSlot(partner, startsAt, capacity, session) {
  const filter = { partner, startsAt }
  const existingQuery = PartnerPickupSlot.findOne(filter)
  if (session) existingQuery.session(session)
  const existing = await existingQuery
  if (existing) return existing

  const legacyReservations = await Order.aggregate([
    { $match: { partner, pickupAt: startsAt, status: { $in: ['active', 'confirmed'] } } },
    { $group: { _id: '$customer' } },
    { $count: 'customers' },
  ]).session(session)
  return PartnerPickupSlot.findOneAndUpdate(
    filter,
    {
      $setOnInsert: {
        partner,
        startsAt,
        capacity,
        reservedCount: legacyReservations[0]?.customers || 0,
      },
    },
    { upsert: true, returnDocument: 'after', session },
  )
}

export async function getPickupSlotsForListings(listings, { futureAfter, session } = {}) {
  if (!listings.length) return new Map()

  const listingById = new Map(listings.map((listing) => [idString(listing._id), listing]))
  const partnerIds = [...new Set(listings.map((listing) => idString(listing.partner)))]
  const earliestSlotStart = futureAfter
    ? new Date(futureAfter.getTime() - Math.max(...listings.map((listing) => (listing.pickupSlotMinutes ?? 15) * 60 * 1000)))
    : null
  const slotQuery = PickupSlot.find({
    listing: { $in: [...listingById.keys()] },
    ...(earliestSlotStart ? { startsAt: { $gte: earliestSlotStart } } : {}),
  }).sort({ startsAt: 1 })
  if (session) slotQuery.session(session)
  const listingSlots = await slotQuery.lean()
  if (!listingSlots.length) return new Map()

  const startsAt = [...new Set(listingSlots.map((slot) => new Date(slot.startsAt).toISOString()))]
    .map((time) => new Date(time))
  const partnerSlotQuery = PartnerPickupSlot.find({
    partner: { $in: partnerIds },
    startsAt: { $in: startsAt },
  })
  if (session) partnerSlotQuery.session(session)
  const partnerSlots = await partnerSlotQuery.lean()
  const sharedByKey = new Map(
    partnerSlots.map((slot) => [slotKey(idString(slot.partner), slot.startsAt), slot]),
  )

  const byListing = new Map()
  for (const slot of listingSlots) {
    const listingId = idString(slot.listing)
    const listing = listingById.get(listingId)
    if (!listing) continue
    const slotDurationMs = (listing.pickupSlotMinutes ?? 15) * 60 * 1000
    if (futureAfter && slot.startsAt.getTime() + slotDurationMs <= futureAfter.getTime()) continue
    const shared = sharedByKey.get(slotKey(idString(listing.partner), slot.startsAt))
    const capacity = shared?.capacity ?? slot.capacity
    const reservedCount = shared?.reservedCount ?? slot.reservedCount
    if (!byListing.has(listingId)) byListing.set(listingId, [])
    byListing.get(listingId).push({
      startsAt: slot.startsAt,
      capacity,
      reservedCount,
      isFull: reservedCount >= capacity,
    })
  }
  return byListing
}
