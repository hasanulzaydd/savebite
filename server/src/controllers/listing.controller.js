//Search and Filter BE (SK)

import { randomInt } from 'node:crypto'
import mongoose from 'mongoose'
import { Listing } from '../models/Listing.js'
import { Order } from '../models/Order.js'
import { Partner } from '../models/Partner.js'
import { PickupSlot } from '../models/PickupSlot.js'
import { PartnerPickupSlot } from '../models/PartnerPickupSlot.js'
import { getSettings } from '../models/Settings.js'
import { User } from '../models/User.js'
import { Voucher } from '../models/Voucher.js'
import { closeUnavailableListings } from '../services/listingLifecycle.js'
import { hasActivePlus, canAccessListing } from '../services/subscription.js'
import { ensurePartnerPickupSlot, getPickupSlotsForListings } from '../services/pickupSlots.js'
import { packagingFeeFor, totalPackagingFee } from '../utils/packagingFees.js'
import { HttpError } from '../utils/httpError.js'
import { createNotification } from '../services/notifications.js'
import { emailReservationPlaced } from '../services/email.js'
import { calculateOrderSavings } from '../utils/orderSavings.js'
import { hasConfiguredOpeningSchedule } from '../utils/openingSchedule.js'
import { buildAreaFilter, buildListingFilter, slotsForPickupTime, withListingDefaults } from '../utils/listingSearch.js'
import { isLocationWithinRadius, partnerLocationQueryForRadius } from '../utils/partnerLocation.js'
import { summarizeMapPartners } from '../utils/nearbyPartners.js'

function idString(value) {
  return String(value && typeof value === 'object' && value._id ? value._id : value)
}

export function groupReservationsByShopAndSlot(items) {
  const groups = new Map()
  for (const item of items) {
    const key = `${idString(item.partner._id)}:${new Date(item.pickupAt).toISOString()}`
    if (!groups.has(key)) {
      groups.set(key, {
        partner: item.partner._id,
        pickupAt: new Date(item.pickupAt),
        items: [],
      })
    }
    groups.get(key).items.push(item)
  }
  return [...groups.values()]
}

// Approved partners whose account isn't blocked (M3.4): a blocked partner can't confirm or hand
// over orders, so their food must not be shown or reserved.
async function openPartnerFilter(extra = {}, session = null) {
  const blockedUsers = await User.distinct('_id', { role: 'partner', status: 'blocked' }).session(session)
  return { ...extra, approvalStatus: 'approved', user: { $nin: blockedUsers } }
}

// Areas of approved partners that currently have something to reserve; feeds the Area dropdown.
async function listSearchableAreas(now) {
  const partnerIds = await Listing.distinct('partner', {
    status: 'active',
    quantity: { $gt: 0 },
    pickupEnd: { $gt: now },
  })
  const areas = await Partner.distinct('area', await openPartnerFilter({ _id: { $in: partnerIds } }))
  return [...new Set(areas.map((area) => area.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b))
}

//Change result sorting or which listings are returned
// GET /api/listings, optionally filtered by ?q=&area=&category=&diet=&pickupTime=&minPrice=&maxPrice=
// (validated by listingSearchSchema). Only approved partners' active listings are ever searched.
export async function listAvailableListings(req, res) {
  await closeUnavailableListings()
  const now = new Date()
  const filters = req.validatedQuery || {}
  const partnerFilter = await openPartnerFilter()
  if (filters.area) partnerFilter.area = buildAreaFilter(filters.area)
  if (filters.nearLat !== undefined) {
    Object.assign(partnerFilter, partnerLocationQueryForRadius(
      { lat: filters.nearLat, lng: filters.nearLng },
      filters.radiusKm,
    ))
  }
  const [partnerCandidates, settings, areas] = await Promise.all([
    Partner.find(partnerFilter).select('_id location').lean(),
    getSettings(),
    listSearchableAreas(now),
  ])
  const partners = filters.nearLat === undefined
    ? partnerCandidates
    : partnerCandidates.filter((partner) => isLocationWithinRadius(
      { lat: filters.nearLat, lng: filters.nearLng },
      partner.location,
      filters.radiusKm,
    ))
  const listings = await Listing.find(buildListingFilter(filters, {
    partnerIds: partners.map((partner) => partner._id),
    now,
    activePlus: hasActivePlus(req.user, now),
  }))
    .populate('partner', 'businessName businessType photoUrl area address location openingSchedule bagFee foodBoxFee')
    .sort({ pickupEnd: 1, _id: 1 }) // soonest deadline first
    .limit(100)
    .lean()
  const scheduledListings = listings.filter(
    (listing) =>
      hasConfiguredOpeningSchedule(listing.partner.openingSchedule) &&
      canAccessListing(req.user, listing, now),
  )
  const byListing = await getPickupSlotsForListings(scheduledListings, { futureAfter: now })
  const partnerIds = [...new Set(scheduledListings.map((listing) => idString(listing.partner._id)))]
  const reviewGroups = partnerIds.length
    ? await Order.aggregate([
      {
        $match: {
          partner: { $in: partnerIds.map((id) => new mongoose.Types.ObjectId(id)) },
          status: 'completed',
          rating: { $gte: 1, $lte: 5 },
          review: { $type: 'string', $ne: '' },
          reviewedAt: { $type: 'date' },
        },
      },
      {
        $group: {
          _id: '$partner',
          averageRating: { $avg: '$rating' },
          reviewCount: { $sum: 1 },
          reviews: {
            $topN: {
              n: 5,
              sortBy: { reviewedAt: -1 },
              output: {
                rating: '$rating',
                review: '$review',
                reviewedAt: '$reviewedAt',
                customer: '$customer',
              },
            },
          },
        },
      },
      {
        $project: {
          averageRating: { $round: ['$averageRating', 1] },
          reviewCount: 1,
          reviews: { $slice: ['$reviews', 5] },
        },
      },
    ])
    : []
  const reviewCustomerIds = reviewGroups.flatMap((group) => group.reviews.map((review) => review.customer))
  const reviewCustomers = reviewCustomerIds.length
    ? await User.find({ _id: { $in: reviewCustomerIds } }).select('name').lean()
    : []
  const customerNameById = new Map(reviewCustomers.map((customer) => [idString(customer._id), customer.name]))
  const reviewSummaryByPartner = new Map(reviewGroups.map((group) => [
    idString(group._id),
    {
      averageRating: group.averageRating,
      reviewCount: group.reviewCount,
      reviews: group.reviews.map((review) => ({
        rating: review.rating,
        review: review.review,
        reviewedAt: review.reviewedAt,
        customerName: (customerNameById.get(idString(review.customer)) || 'Customer').split(' ')[0],
      })),
    },
  ]))

  const availableListings = scheduledListings.map((listing) => ({
    ...withListingDefaults(listing),
    id: listing._id,
    partner: {
      ...listing.partner,
      ratingSummary: reviewSummaryByPartner.get(idString(listing.partner._id)) || {
        averageRating: null,
        reviewCount: 0,
        reviews: [],
      },
    },
    slots: slotsForPickupTime(byListing.get(String(listing._id)) || [], filters.pickupTime),
  })).filter((listing) => listing.slots.length > 0)

  res.json({
    maxQuantityPerOrder: settings.maxQuantityPerOrder,
    serviceFee: hasActivePlus(req.user, now)
      ? 0
      : settings.serviceFeeFree,
    areas,
    listings: availableListings,
  })
}

// GET /api/listings/nearby returns every approved partner, not the 100-listing page cap.
export async function listNearbyPartners(req, res) {
  await closeUnavailableListings()
  const now = new Date()
  const filters = req.validatedQuery || {}
  const partnerFilter = await openPartnerFilter()
  const [partners, areas] = await Promise.all([
    Partner.find(partnerFilter)
      .select('_id businessName businessType photoUrl area address location')
      .lean(),
    listSearchableAreas(now),
  ])
  const listings = await Listing.find(buildListingFilter(filters, {
    partnerIds: partners.map((partner) => partner._id),
    now,
    activePlus: hasActivePlus(req.user, now),
  }))
    .populate('partner', 'businessName businessType photoUrl area address location openingSchedule')
    .sort({ pickupEnd: 1, _id: 1 })
    .lean()
  const scheduledListings = listings.filter(
    (listing) =>
      hasConfiguredOpeningSchedule(listing.partner.openingSchedule) &&
      canAccessListing(req.user, listing, now),
  )
  const byListing = await getPickupSlotsForListings(scheduledListings, { futureAfter: now })
  const availableListings = scheduledListings.filter((listing) => {
    const openSlots = (byListing.get(idString(listing._id)) || []).filter((slot) => !slot.isFull)
    return slotsForPickupTime(openSlots, filters.pickupTime).length > 0
  })

  res.json({ areas, partners: summarizeMapPartners(partners, availableListings) })
}

async function reserveItems(customerId, cartItems, voucherId) {
  await closeUnavailableListings()
  const settings = await getSettings()
  for (const item of cartItems) {
    if (item.quantity > settings.maxQuantityPerOrder) {
      throw new HttpError(400, `You can reserve up to ${settings.maxQuantityPerOrder} units per item`, {
        quantity: `Choose no more than ${settings.maxQuantityPerOrder} units`,
      })
    }
  }

  const session = await mongoose.startSession()
  let orders = []

  try {
    await session.withTransaction(async () => {
      orders = []
      const now = new Date()
      const customer = await User.findById(customerId).session(session)

      if (!customer) {
        throw new HttpError(404, 'Customer not found')
      }

      const serviceFee = hasActivePlus(customer, now)
        ? 0
        : settings.serviceFeeFree
      const listingIds = cartItems.map((item) => item.listingId)
      const listings = await Listing.find({ _id: { $in: listingIds } }).session(session)
      const listingById = new Map(listings.map((listing) => [idString(listing._id), listing]))
      if (listingById.size !== cartItems.length) {
        throw new HttpError(409, 'One or more listings are no longer available')
      }

      const partnerIds = [...new Set(listings.map((listing) => idString(listing.partner)))]
      const partners = await Partner.find(await openPartnerFilter({ _id: { $in: partnerIds } }, session)).session(session)
      const partnerById = new Map(partners.map((partner) => [idString(partner._id), partner]))
      const normalizedItems = []

      for (const item of cartItems) {
        const listing = listingById.get(idString(item.listingId))

        if (!canAccessListing(customer, listing, now)) {
          throw new HttpError(
            403,
            'This listing is currently available exclusively to Plus customers. Please try again after the early access period.',
          )
        }

        const pickupAt = new Date(item.pickupAt)
        const slotDurationMs = (listing.pickupSlotMinutes ?? 15) * 60 * 1000
        const slotEndsAt = Math.min(pickupAt.getTime() + slotDurationMs, listing.pickupEnd.getTime())
        if (
          listing.status !== 'active' ||
          listing.pickupEnd <= now ||
          listing.quantity < item.quantity
        ) {
          throw new HttpError(409, `${listing.itemName} is no longer available in that quantity`)
        }
        if (slotEndsAt <= now.getTime()) {
          throw new HttpError(400, `Choose a current or future ${listing.pickupSlotMinutes ?? 15}-minute pickup slot`)
        }
        if (pickupAt < listing.pickupStart || pickupAt >= listing.pickupEnd) {
          throw new HttpError(400, `Choose a pickup slot within ${listing.itemName}'s pickup window`)
        }

        const partner = partnerById.get(idString(listing.partner))
        if (!partner) throw new HttpError(409, 'A partner in this cart is not currently approved')
        const packagingType = item.packagingType || 'none'
        const packagingFee = packagingFeeFor(partner, packagingType)
        const itemSlot = await PickupSlot.findOne({ listing: listing._id, startsAt: pickupAt }).session(session)
        if (!itemSlot) {
          throw new HttpError(400, `Choose a valid ${listing.pickupSlotMinutes ?? 15}-minute pickup slot for ${listing.itemName}`)
        }

        normalizedItems.push({ ...item, packagingType, packagingFee, pickupAt, listing, partner, itemSlot })
      }

      const groups = groupReservationsByShopAndSlot(normalizedItems)
      let voucher
      if (voucherId) {
        if (groups.length !== 1) {
          throw new HttpError(400, 'Use a voucher with items from one shop and one pickup time')
        }
        voucher = await Voucher.findOne({
          _id: voucherId,
          customer: customerId,
          status: 'available',
        }).session(session)
        if (!voucher) throw new HttpError(409, 'This voucher is no longer available')
        const subtotal = groups[0].items.reduce((sum, item) => sum + item.listing.salePrice * item.quantity, 0)
        if (voucher.amount > subtotal) {
          throw new HttpError(400, 'The order total must be at least the voucher value')
        }
      }
      for (const group of groups) {
        const fallbackCapacity = group.items[0].itemSlot.capacity
        const slot = await ensurePartnerPickupSlot(group.partner, group.pickupAt, fallbackCapacity, session)
        const reservedSlot = await PartnerPickupSlot.findOneAndUpdate(
          { _id: slot._id, reservedCount: { $lt: slot.capacity } },
          { $inc: { reservedCount: 1 } },
          { returnDocument: 'after', session },
        )
        if (!reservedSlot) throw new HttpError(409, 'A pickup slot for this shop is full')
      }

      for (const item of normalizedItems) {
        const { listing, quantity } = item
        const updatedListing = await Listing.findOneAndUpdate(
          {
            _id: listing._id,
            status: 'active',
            pickupEnd: { $gt: now },
            quantity: { $gte: quantity },
          },
          {
            $inc: { quantity: -quantity },
            $set: { firstReservedAt: listing.firstReservedAt || now },
          },
          { returnDocument: 'after', session },
        )
        if (!updatedListing) throw new HttpError(409, `${listing.itemName} is no longer available`)

        if (updatedListing.quantity === 0) {
          updatedListing.status = 'soldOut'
          updatedListing.closedAt = now
          await updatedListing.save({ session })
        }
      }

      for (const [groupIndex, group] of groups.entries()) {
        const firstItem = group.items[0]
        const items = group.items.map((item) => ({
          listing: item.listing._id,
          quantity: item.quantity,
          unitPrice: item.listing.salePrice,
          originalUnitPrice: item.listing.originalPrice,
          packagingType: item.packagingType,
          packagingFee: item.packagingFee,
        }))
        const quantity = items.reduce((total, item) => total + item.quantity, 0)
        const subtotalPrice = Math.round(items.reduce((total, item) => total + item.unitPrice * item.quantity, 0) * 100) / 100
        const packagingFee = totalPackagingFee(items)
        const voucherDiscount = voucher && groupIndex === 0 ? voucher.amount : 0
        const totalPrice = Math.round((subtotalPrice - voucherDiscount + serviceFee + packagingFee) * 100) / 100
        const totalSavings = calculateOrderSavings(items)
        const order = new Order({
          customer: customerId,
          partner: group.partner,
          listing: firstItem.listing._id,
          items,
          quantity,
          unitPrice: firstItem.listing.salePrice,
          totalPrice,
          subtotalPrice,
          serviceFee,
          packagingFee,
          voucherDiscount,
          ...(voucherDiscount > 0 && { voucher: voucher._id }),
          totalSavings,
          co2FactorKg: settings.co2PerMealKg,
          pickupAt: group.pickupAt,
          pickupCode: String(randomInt(100000, 1000000)),
        })
        await order.save({ session })
        if (voucherDiscount > 0) {
          const redeemed = await Voucher.findOneAndUpdate(
            { _id: voucher._id, customer: customerId, status: 'available' },
            { $set: { status: 'redeemed', redeemedOrder: order._id, redeemedAt: now } },
            { returnDocument: 'after', session },
          )
          if (!redeemed) throw new HttpError(409, 'This voucher has already been used')
        }
        orders.push(order)
      }
    })
  } finally {
    await session.endSession()
  }

  return orders
}

function orderResponse(order) {
  return {
    id: order._id,
    pickupCode: order.pickupCode,
    quantity: order.quantity,
    unitPrice: order.unitPrice,
    totalPrice: order.totalPrice,
    subtotalPrice: order.subtotalPrice ?? order.totalPrice,
    serviceFee: order.serviceFee ?? 0,
    packagingFee: order.packagingFee ?? 0,
    voucherDiscount: order.voucherDiscount ?? 0,
    totalSavings: order.totalSavings ?? 0,
    pickupAt: order.pickupAt,
    status: order.status,
    items: order.items,
  }
}

export async function createCartReservation(req, res) {
  const orders = await reserveItems(req.user._id, req.body.items, req.body.voucherId)
  await Promise.all(orders.map((order) => createNotification({
    userId: req.user._id, title: 'Reservation placed',
    message: `Your request was sent to the shop. Pickup at ${new Date(order.pickupAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })} is awaiting partner confirmation. Pickup code: ${order.pickupCode}.`,
  }).catch((error) => console.error('Could not create reservation notification', error))))
  emailReservationPlaced(orders.map((order) => order._id))
  res.status(201).json({ orders: orders.map(orderResponse) })
}

export async function createReservation(req, res) {
  const orders = await reserveItems(req.user._id, [{
    listingId: req.params.id,
    pickupAt: req.body.pickupAt,
    quantity: req.body.quantity,
    packagingType: req.body.packagingType,
  }])
  await createNotification({ userId: req.user._id, title: 'Reservation placed', message: `Your request was sent to the shop. Pickup at ${new Date(orders[0].pickupAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })} is awaiting partner confirmation. Pickup code: ${orders[0].pickupCode}.` }).catch((error) => console.error('Could not create reservation notification', error))
  emailReservationPlaced([orders[0]._id])
  res.status(201).json({ order: orderResponse(orders[0]) })
}
