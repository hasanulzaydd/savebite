//Rewards points BE (SK)

import mongoose from 'mongoose'
import { partnerAnalytics } from '../services/analytics.js'
import { guardListingCreation } from '../services/qualityReports.js'
import { Partner } from '../models/Partner.js'
import { Listing } from '../models/Listing.js'
import { Order } from '../models/Order.js'
import { Voucher } from '../models/Voucher.js'
import { getSettings } from '../models/Settings.js'
import { HttpError } from '../utils/httpError.js'
import { createNotification } from '../services/notifications.js'
import { emailOrderCancelled } from '../services/email.js'
import { runFraudCheck } from '../services/fraud.js'
import { calculateSalePrice, expiryEnd, reportDateRange } from '../utils/listingRules.js'
import { getPickupSlotsForListings, saveListingPickupSlots } from '../services/pickupSlots.js'
import { closeUnavailableListings } from '../services/listingLifecycle.js'
import { partnerSummary } from './auth.controller.js'
import { PartnerPickupSlot } from '../models/PartnerPickupSlot.js'
import { awardCompletedPickup } from '../services/rewards.js'
import { hasConfiguredOpeningSchedule, openingHoursLabel } from '../utils/openingSchedule.js'
import { normalizePartnerLocation } from '../utils/partnerLocation.js'

async function ownApplication(userId) {
  const partner = await Partner.findOne({ user: userId })
  if (!partner) throw new HttpError(404, 'No partner application found')
  return partner
}

export async function getApplication(req, res) {
  res.json({ partner: partnerSummary(await ownApplication(req.user._id)) })
}

export function getPartnerProfile(req, res) {
  const { listingSuspended, listingSuspendedAt, listingSuspensionReason } = req.partner
  res.json({ partner: {
    ...partnerSummary(req.partner), listingSuspended, listingSuspendedAt, listingSuspensionReason,
  } })
}

export async function updatePartnerLocation(req, res) {
  const partner = await ownApplication(req.user._id)
  partner.location = { lat: req.body.lat, lng: req.body.lng }
  await partner.save()
  res.json({ partner: partnerSummary(partner) })
}

async function rebuildUnreservedListings(partner) {
  const listings = await Listing.find({
    partner: partner._id,
    firstReservedAt: null,
    status: { $in: ['active', 'paused'] },
    pickupEnd: { $gt: new Date() },
  })

  for (const listing of listings) {
    listing.pickupSlotMinutes = 30
    await listing.save()
    await saveListingPickupSlots(listing, null, true, partner.openingSchedule)
  }
}

export async function updatePartnerProfile(req, res) {
  const { openingSchedule, ...profile } = req.body
  const addressChanged = req.partner.address !== profile.address || req.partner.area !== profile.area
  if (addressChanged) req.partner.location = undefined
  Object.assign(req.partner, profile, {
    openingSchedule,
    openingHours: openingHoursLabel(openingSchedule),
  })
  await req.partner.save()
  await rebuildUnreservedListings(req.partner)
  res.json({ partner: partnerSummary(req.partner) })
}

function listingResponse(listing, slots = []) {
  const value = listing.toObject()
  return { ...value, pickupSlotMinutes: value.pickupSlotMinutes ?? 15, id: value._id, slots }
}

function requireMinimumDiscount(discountPercent, minimum) {
  if (discountPercent < minimum) {
    throw new HttpError(400, `Discount must be at least ${minimum}%`, {
      discountPercent: `Use a discount of at least ${minimum}%`,
    })
  }
}

export async function listPartnerListings(req, res) {
  await closeUnavailableListings()
  const [listings, settings] = await Promise.all([
    Listing.find({ partner: req.partner._id }).sort({ createdAt: -1 }),
    getSettings(),
  ])
  const byListing = hasConfiguredOpeningSchedule(req.partner.openingSchedule)
    ? await getPickupSlotsForListings(listings, { futureAfter: new Date() })
    : new Map()
  res.json({
    minimumDiscountPercent: settings.minDiscountPercent,
    listings: listings.map((listing) => listingResponse(listing, byListing.get(String(listing._id)) || [])),
  })
}

function listingValues(input, partnerId, minimumDiscount, pickupStart = new Date()) {
  requireMinimumDiscount(input.discountPercent, minimumDiscount)
  const pickupEnd = expiryEnd(input.expiryDate)
  if (!pickupEnd || pickupEnd <= new Date() || pickupEnd <= pickupStart) {
    throw new HttpError(400, 'Choose an expiration date that is still in the future', {
      expiryDate: 'Choose today or a later date',
    })
  }

  return {
    partner: partnerId,
    ...input,
    expiryDate: pickupEnd,
    pickupStart,
    pickupEnd,
    pickupSlotMinutes: 30,
    salePrice: calculateSalePrice(input.originalPrice, input.discountPercent),
  }
}

export async function createListing(req, res) {
  if (!req.partner.address?.trim() || !normalizePartnerLocation(req.partner.location)) {
    throw new HttpError(409, 'Add your business address and choose its exact map point in your profile before posting listings')
  }
  if (!hasConfiguredOpeningSchedule(req.partner.openingSchedule)) {
    throw new HttpError(409, 'Set valid opening and closing times in your business profile before posting listings')
  }
  const settings = await getSettings()
  const pickupStart = new Date()
  const values = listingValues(req.body, req.partner._id, settings.minDiscountPercent, pickupStart)
  const session = await mongoose.startSession()
  let listing

  try {
    await session.withTransaction(async () => {
      await guardListingCreation(req.partner._id, session)
      listing = new Listing(values)
      await listing.save({ session })
      await saveListingPickupSlots(listing, session, false, req.partner.openingSchedule)
    })
  } finally {
    await session.endSession()
  }

  res.status(201).json({ listing: listingResponse(listing) })
}

export async function updateListing(req, res) {
  const settings = await getSettings()
  const session = await mongoose.startSession()
  let listing

  try {
    await session.withTransaction(async () => {
      listing = await Listing.findOne({ _id: req.params.id, partner: req.partner._id }).session(session)
      if (!listing) throw new HttpError(404, 'Listing not found')
      if (listing.firstReservedAt) {
        throw new HttpError(409, 'A listing cannot be edited after its first reservation')
      }

      const values = listingValues(
        req.body,
        req.partner._id,
        settings.minDiscountPercent,
        listing.pickupStart,
      )
      Object.assign(listing, values)
      await listing.save({ session })
      await saveListingPickupSlots(listing, session, true, req.partner.openingSchedule)
    })
  } finally {
    await session.endSession()
  }

  res.json({ listing: listingResponse(listing) })
}

export async function updateListingStatus(req, res) {
  await closeUnavailableListings()
  const listing = await Listing.findOne({ _id: req.params.id, partner: req.partner._id })
  if (!listing) throw new HttpError(404, 'Listing not found')
  if (listing.firstReservedAt) {
    throw new HttpError(409, 'A listing cannot be paused or resumed after its first reservation')
  }
  if (req.body.status === 'active' && listing.pickupEnd <= new Date()) {
    throw new HttpError(409, 'An expired listing cannot be reopened')
  }
  if (req.body.status === 'active' && listing.quantity <= 0) {
    throw new HttpError(409, 'A sold-out listing cannot be reopened')
  }

  listing.status = req.body.status
  listing.closedAt = undefined
  await listing.save()
  res.json({ listing: listingResponse(listing) })
}

export async function getPartnerAnalytics(req, res) {
  const { period, date } = req.validatedQuery
  const range = reportDateRange(period, date)
  // The tracker accounts for fees and repayments. Keep pickup and rating statistics here.
  const financials = await partnerAnalytics(req.user, req.validatedQuery)
  const completed = await Order.aggregate([
    {
      $match: {
        partner: req.partner._id,
        status: 'completed',
        completedAt: { $gte: range.start, $lt: range.end },
      },
    },
    {
      $facet: {
        totals: [{
          $group: {
            _id: null,
            mealsSold: { $sum: '$quantity' },
            averageRating: { $avg: '$rating' },
            ratingCount: { $sum: { $cond: [{ $gte: ['$rating', 1] }, 1, 0] } },
          },
        }],
        peakHour: [
          {
            $group: {
              _id: { $hour: { date: '$pickupAt', timezone: 'Asia/Dhaka' } },
              reservations: { $sum: 1 },
            },
          },
          { $sort: { reservations: -1, _id: 1 } },
          { $limit: 1 },
        ],
      },
    },
  ])
  const totals = completed[0]?.totals[0]
  const peakHour = completed[0]?.peakHour[0]

  res.json({
    analytics: {
      ...financials,
      mealsSold: totals?.mealsSold || 0,
      peakPickupHour: peakHour ? `${String(peakHour._id).padStart(2, '0')}:00` : null,
      peakPickupReservations: peakHour?.reservations || 0,
      averageRating: totals?.averageRating ?? null,
      ratingCount: totals?.ratingCount || 0,
    },
  })
}

export async function listPartnerReviews(req, res) {
  const filter = {
    partner: req.partner._id,
    status: 'completed',
    rating: { $gte: 1, $lte: 5 },
    review: { $type: 'string', $ne: '' },
    reviewedAt: { $type: 'date' },
  }
  const [summary, reviews] = await Promise.all([
    Order.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          averageRating: { $avg: '$rating' },
          reviewCount: { $sum: 1 },
        },
      },
      { $project: { _id: 0, averageRating: { $round: ['$averageRating', 1] }, reviewCount: 1 } },
    ]),
    Order.find(filter)
      .sort({ reviewedAt: -1 })
      .limit(50)
      .populate('customer', 'name')
      .populate('listing', 'itemName')
      .populate('items.listing', 'itemName')
      .lean(),
  ])

  res.json({
    averageRating: summary[0]?.averageRating ?? null,
    reviewCount: summary[0]?.reviewCount ?? 0,
    reviews: reviews.map((order) => ({
      rating: order.rating,
      review: order.review,
      reviewedAt: order.reviewedAt,
      customerName: order.customer?.name || 'Customer',
      itemNames: order.items?.length
        ? order.items.map((item) => item.listing?.itemName).filter(Boolean)
        : [order.listing?.itemName].filter(Boolean),
    })),
  })
}

export async function listPartnerOrders(req, res) {
  const now = new Date()

  const orders = await Order.find({
    partner: req.partner._id,
  })
    .sort({ pickupAt: 1 })
    .select('-pickupCode')
    .populate('customer', 'name')
    .populate('listing', 'itemName pickupEnd')
    .populate('items.listing', 'itemName pickupEnd')
    .lean()

  const partnerOrders = orders.map((order) => {
      const pickupEnd = order.listing?.pickupEnd
      const expired = pickupEnd
        ? new Date(pickupEnd) <= now
        : false

      return {
        ...order,
        canConfirm:
          order.status === 'active' && !expired,

        canReject:
          order.status === 'active' &&
          order.pickupAt > now,

        canComplete:
          order.status === 'confirmed' &&
          order.pickupAt <= now &&
          !expired &&
          !!pickupEnd,

        canNoShow:
          ['active', 'confirmed'].includes(order.status) &&
          expired,
      }
    })
    .sort((a, b) => {
      const statusPriority = { active: 0, confirmed: 1, completed: 2, rejected: 3, noShow: 4, cancelled: 5 }
      const priorityDifference = statusPriority[a.status] - statusPriority[b.status]
      if (priorityDifference !== 0) return priorityDifference
      if (['active', 'confirmed'].includes(a.status)) return new Date(a.pickupAt) - new Date(b.pickupAt)
      return new Date(b.createdAt) - new Date(a.createdAt)
    })

  res.json({ orders: partnerOrders })
}

export async function updatePartnerOrderStatus(req, res) {
  const { status, pickupCode } = req.body
  const order = await Order.findOne({ _id: req.params.id, partner: req.partner._id })
  if (!order) throw new HttpError(404, 'Order not found')
  const listing = await Listing.findById(order.listing)
    .select('pickupEnd')
    .lean()

  const pickupEnd = listing?.pickupEnd
    ? new Date(listing.pickupEnd)
    : null

  if (status === 'confirmed') {
    if (!pickupEnd || pickupEnd <= new Date()) {
      throw new HttpError(409, 'The pickup window has ended')
    }
    if (order.status !== 'active') throw new HttpError(409, 'Only awaiting orders can be confirmed')
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, partner: req.partner._id, status: 'active' },
      { $set: { status: 'confirmed' } },
      { returnDocument: 'after' },
    )
    if (!updated) throw new HttpError(409, 'This order is no longer awaiting confirmation')
    await createNotification({ userId: updated.customer, title: 'Order confirmed', message: 'The shop confirmed your reservation. Check your order for pickup details.' }).catch((error) => console.error('Could not create confirmation notification', error))
    return res.json({ order: { id: updated._id, status: updated.status } })
  }

  if (status === 'completed') {
    if (order.status !== 'confirmed') {
      throw new HttpError(
        409,
        'Only confirmed orders can be marked picked up'
      )
    }

    const completedAt = new Date()

    if (order.pickupAt > completedAt) {
      throw new HttpError(409, 'The pickup time has not started yet')
    }

    if (!pickupEnd || completedAt >= pickupEnd) {
      throw new HttpError(409, 'The pickup window has ended')
    }

    if (order.pickupCode !== pickupCode) {
      throw new HttpError(400, 'Incorrect pickup code')
    }

    const session = await mongoose.startSession()
    let updated
    let rewards = { pointsEarned: 0, bonusEarned: 0 }

    try {
      await session.withTransaction(async () => {
        updated = await Order.findOneAndUpdate(
          {
            _id: order._id,
            partner: req.partner._id,
            status: 'confirmed',
            pickupCode,
            pickupAt: { $lte: completedAt },
          },
          {
            $set: {
              status: 'completed',
              completedAt,
            },
          },
          { returnDocument: 'after', session }
        )

        if (!updated) {
          throw new HttpError(
            409,
            'This order is no longer available for pickup'
          )
        }

        rewards = await awardCompletedPickup(
          updated,  //	Change when earning points is triggered
          completedAt,
          session
        )
      })
    } finally {
      await session.endSession()
    }

    await createNotification({ userId: updated.customer, title: 'Order picked up', message: 'Your SaveBite reservation has been marked as picked up.' }).catch((error) => console.error('Could not create pickup notification', error))
    return res.json({
      order: {
        id: updated._id,
        status: updated.status,
        completedAt: updated.completedAt,
      },
      rewards,
    })
  }

  if (status === 'noShow') {
    if (!['active', 'confirmed'].includes(order.status)) {
      throw new HttpError(
        409,
        'Only pending or confirmed orders can be marked No-Show'
      )
    }

    if (!pickupEnd || new Date() < pickupEnd) {
      throw new HttpError(
        409,
        'The pickup window has not ended yet'
      )
    }

    const updated = await Order.findOneAndUpdate(
      {
        _id: order._id,
        partner: req.partner._id,
        status: { $in: ['active', 'confirmed'] },
      },
      {
        $set: {
          status: 'noShow',
        },
      },
      { returnDocument: 'after' }
    )

    if (!updated) {
      throw new HttpError(
        409,
        'This order can no longer be marked No-Show'
      )
    }

    await runFraudCheck(updated.customer)

    return res.json({
      order: {
        id: updated._id,
        status: updated.status,
      },

    })
  }

  const session = await mongoose.startSession()
  let updated
  try {
    await session.withTransaction(async () => {
      const now = new Date()
      updated = await Order.findOneAndUpdate(
        { _id: order._id, partner: req.partner._id, status: 'active', pickupAt: { $gt: now } },
        { $set: { status: 'rejected' } },
        { returnDocument: 'after', session },
      )
      if (!updated) throw new HttpError(409, 'This order is no longer awaiting confirmation')

      const items = order.items?.length
        ? order.items
        : [{ listing: order.listing, quantity: order.quantity }]
      for (const item of items) {
        const listing = await Listing.findOneAndUpdate(
          {
            _id: item.listing,
            partner: req.partner._id,
            status: { $in: ['active', 'soldOut'] },
            pickupEnd: { $gt: now },
          },
          {
            $inc: { quantity: item.quantity },
            $set: { status: 'active' },
            $unset: { closedAt: 1 },
          },
          { returnDocument: 'after', session },
        )
        if (!listing) throw new HttpError(409, 'Reserved food can no longer be returned to available stock')
      }

      const pickupSlot = await PartnerPickupSlot.findOneAndUpdate(
        { partner: req.partner._id, startsAt: order.pickupAt, reservedCount: { $gt: 0 } },
        { $inc: { reservedCount: -1 } },
        { returnDocument: 'after', session },
      )
      if (!pickupSlot) throw new HttpError(409, 'The reserved pickup capacity could not be released')

      if (order.voucher) {
        const voucher = await Voucher.findOneAndUpdate(
          { _id: order.voucher, customer: order.customer, status: 'redeemed', redeemedOrder: order._id },
          { $set: { status: 'available' }, $unset: { redeemedOrder: 1, redeemedAt: 1 } },
          { returnDocument: 'after', session },
        )
        if (!voucher) throw new HttpError(409, 'The voucher could not be returned')
      }
    })
  } finally {
    await session.endSession()
  }

  await createNotification({ userId: updated.customer, title: 'Order update', message: 'The shop could not fulfill your reservation. Your payment voucher, if used, has been returned.' }).catch((error) => console.error('Could not create rejection notification', error))
  emailOrderCancelled(updated._id, 'partner')
  res.json({ order: { id: updated._id, status: updated.status, completedAt: updated.completedAt } })
}

// A rejected partner fixes their details and sends the application back for review.
export async function resubmitApplication(req, res) {
  const partner = await ownApplication(req.user._id)
  if (partner.approvalStatus !== 'rejected') {
    throw new HttpError(409, 'Only a rejected application can be resubmitted')
  }

  const { tradeLicenseNumber } = req.body
  if (await Partner.exists({ tradeLicenseNumber, _id: { $ne: partner._id } })) {
    throw new HttpError(409, 'This trade licence number is already registered', {
      tradeLicenseNumber: 'This trade licence number is already registered',
    })
  }

  const addressChanged = partner.address !== req.body.address || partner.area !== req.body.area
  if (addressChanged) partner.location = undefined

  Object.assign(partner, req.body, {
    approvalStatus: 'pending',
    rejectionReason: '',
    reviewedBy: undefined,
    reviewedAt: undefined,
    submittedAt: new Date(),
  })
  await partner.save()
  res.json({ partner: partnerSummary(partner) })
}
