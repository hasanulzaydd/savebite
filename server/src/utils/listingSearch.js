//Search and Filter BE (SK)

// Pure helpers for the customer search page (M1.2). No database access, so they are easy to test.
import { EARLY_ACCESS_MS } from '../services/subscription.js'

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000 // Bangladesh has no daylight saving time

// Pickup-time presets, as minutes after midnight in Dhaka time: [from, to).
export const PICKUP_TIME_RANGES = {
  morning: { label: 'Morning (6 am–12 pm)', from: 6 * 60, to: 12 * 60 },
  afternoon: { label: 'Afternoon (12–5 pm)', from: 12 * 60, to: 17 * 60 },
  evening: { label: 'Evening (5–10 pm)', from: 17 * 60, to: 22 * 60 },
}

export function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function dhakaMinutesOfDay(value) {
  const ms = new Date(value).getTime()
  if (!Number.isFinite(ms)) return null
  const local = new Date(ms + DHAKA_OFFSET_MS)
  return local.getUTCHours() * 60 + local.getUTCMinutes()
}

// True when a pickup slot starts inside the chosen time-of-day preset.
export function slotInPickupTime(slot, pickupTime) {
  const range = PICKUP_TIME_RANGES[pickupTime]
  if (!range) return true
  const minutes = dhakaMinutesOfDay(slot.startsAt)
  return minutes !== null && minutes >= range.from && minutes < range.to
}

// Keep only the slots a customer could actually book at the chosen time.
export function slotsForPickupTime(slots, pickupTime) {
  if (!pickupTime) return slots
  return slots.filter((slot) => !slot.isFull && slotInPickupTime(slot, pickupTime))
}

//change matches a category,name,diet or price
// Mongo filter for the listing-level fields (everything except area and pickup time).
// Listings saved before M1.2 have no category / dietType, so 'other' and 'non-veg' also match a missing field.
export function buildListingFilter(
  filters,
  { partnerIds, now = new Date(), activePlus = false },
) {
  const query = {
    partner: { $in: partnerIds },
    status: 'active',
    quantity: { $gt: 0 },
    pickupEnd: { $gt: now },
  }
    if (!activePlus) {
    query.$or = [
      { createdAt: { $lte: new Date(now.getTime() - EARLY_ACCESS_MS) } },
      { createdAt: null },
    ]
  }
  if (filters.q) query.itemName = { $regex: escapeRegExp(filters.q), $options: 'i' }
  if (filters.category) {
    query.category = filters.category === 'other' ? { $in: ['other', null] } : filters.category
  }
  if (filters.diet) {
    query.dietType = filters.diet === 'non-veg' ? { $in: ['non-veg', null] } : filters.diet
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    query.salePrice = {}
    if (filters.minPrice !== undefined) query.salePrice.$gte = filters.minPrice
    if (filters.maxPrice !== undefined) query.salePrice.$lte = filters.maxPrice
  }
  return query
}

// Case-insensitive exact match for the area dropdown.
export function buildAreaFilter(area) {
  return { $regex: `^${escapeRegExp(area)}$`, $options: 'i' }
}

export function withListingDefaults(listing) {
  return { ...listing, category: listing.category ?? 'other', dietType: listing.dietType ?? 'non-veg' }
}
