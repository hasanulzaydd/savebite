import mongoose from 'mongoose'
import { Order } from '../models/Order.js'
import { Listing } from '../models/Listing.js'
import { PartnerPickupSlot } from '../models/PartnerPickupSlot.js'
import { User } from '../models/User.js'
import { HttpError } from '../utils/httpError.js'
import { REVIEW_WINDOW_MS, getReviewEligibility } from '../utils/orderReviews.js'
import { releaseVoucherForOrder } from '../services/rewards.js'
import { calculateOrderSavings } from '../utils/orderSavings.js'
import {
  CANCELLABLE_STATUSES,
  CANCEL_CUTOFF_MS,
  cancellationBlockReason,
  getCancellationEligibility,
  orderGroup,
  orderLines,
} from '../utils/orderCancellation.js'

function customerOrderResponse(order, now) {
  const { canReview, reviewWindowEndsAt } = getReviewEligibility(order, now)
  const { canCancel, cancelDeadline } = getCancellationEligibility(order, now)
  const items = order.items?.length
    ? order.items
    : [{ listing: order.listing, quantity: order.quantity, unitPrice: order.unitPrice }]
  return {
    id: order._id,
    pickupCode: order.pickupCode,
    status: order.status,
    quantity: order.quantity,
    totalPrice: order.totalPrice ?? order.unitPrice * order.quantity,
    totalSavings: order.totalSavings ?? calculateOrderSavings(items),
    voucherDiscount: order.voucherDiscount ?? 0,
    amountDue: Math.round(((order.totalPrice ?? order.unitPrice * order.quantity) - (order.voucherDiscount ?? 0)) * 100) / 100,
    pickupAt: order.pickupAt,
    completedAt: order.completedAt,
    cancelledAt: order.cancelledAt,
    group: orderGroup(order.status),
    canCancel,
    cancelDeadline,
    lines: orderLines(order),
    partner: order.partner,
    items: order.items,
    rating: order.rating,
    review: order.review,
    reviewedAt: order.reviewedAt,
    canReview,
    reviewWindowEndsAt,
  }
}

export async function listCustomerOrders(req, res) {
  const now = new Date()
  const orders = await Order.find({ customer: req.user._id })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('partner', 'businessName businessType photoUrl area')
    .populate('listing', 'itemName originalPrice')
    .populate('items.listing', 'itemName originalPrice')
    .lean()

  res.json({ orders: orders.map((order) => customerOrderResponse(order, now)) })
}

// PATCH /api/customer/orders/:id/cancel
// Cancels an active or confirmed reservation up to 1 hour before pickup starts, returns each item's
// quantity to its listing and frees one pickup-slot place, all in one transaction.
export async function cancelCustomerOrder(req, res) {
  const order = await Order.findOne({ _id: req.params.id, customer: req.user._id })
  if (!order) throw new HttpError(404, 'Order not found')
  const blockReason = cancellationBlockReason(order, new Date())
  if (blockReason) throw new HttpError(409, blockReason)

  const session = await mongoose.startSession()
  let cancelled
  try {
    await session.withTransaction(async () => {
      const now = new Date()
      // The status and time checks sit in the filter, so a double click or a partner action
      // at the same moment can only cancel (and restock) once.
      cancelled = await Order.findOneAndUpdate(
        {
          _id: order._id,
          customer: req.user._id,
          status: { $in: CANCELLABLE_STATUSES },
          pickupAt: { $gte: new Date(now.getTime() + CANCEL_CUTOFF_MS) },
        },
        { $set: { status: 'cancelled', cancelledAt: now } },
        { new: true, session },
      )
      if (!cancelled) throw new HttpError(409, 'This reservation can no longer be cancelled')

      for (const line of orderLines(order)) {
        const listing = await Listing.findOneAndUpdate(
          {
            _id: line.listingId,
            status: { $in: ['active', 'paused', 'soldOut'] },
            pickupEnd: { $gt: now },
          },
          { $inc: { quantity: line.quantity } },
          { new: true, session },
        )
        if (!listing) throw new HttpError(409, 'Reserved food can no longer be returned to available stock')
        if (listing.status === 'soldOut') {
          listing.status = 'active'
          listing.closedAt = undefined
          await listing.save({ session })
        }
      }

      // Every order takes one place in the shop's slot when it is reserved (see reserveItems),
      // so every cancelled order gives exactly one place back.
      const pickupSlot = await PartnerPickupSlot.findOneAndUpdate(
        { partner: order.partner, startsAt: order.pickupAt, reservedCount: { $gt: 0 } },
        { $inc: { reservedCount: -1 } },
        { new: true, session },
      )
      if (!pickupSlot) throw new HttpError(409, 'The reserved pickup capacity could not be released')
      await releaseVoucherForOrder(order._id, session)
    })
  } finally {
    await session.endSession()
  }

  res.json({ order: { id: cancelled._id, status: cancelled.status, cancelledAt: cancelled.cancelledAt } })
}

export async function submitOrderReview(req, res) {
  const now = new Date()
  const order = await Order.findOne({ _id: req.params.id, customer: req.user._id })
  if (!order) throw new HttpError(404, 'Order not found')
  if (order.status !== 'completed') {
    throw new HttpError(409, 'You can review an order after it is completed')
  }
  if (order.rating != null) {
    throw new HttpError(409, 'This order has already been reviewed')
  }

  const { canReview } = getReviewEligibility(order, now)
  if (!canReview) {
    throw new HttpError(409, `Reviews can be submitted from pickup until ${REVIEW_WINDOW_MS / 86400000} days after pickup`)
  }

  const updated = await Order.findOneAndUpdate(
    {
      _id: order._id,
      customer: req.user._id,
      status: 'completed',
      rating: null,
      pickupAt: { $lte: now, $gte: new Date(now.getTime() - REVIEW_WINDOW_MS) },
    },
    {
      $set: {
        rating: req.body.rating,
        review: req.body.review,
        reviewedAt: now,
      },
    },
    { new: true, runValidators: true },
  )
  if (!updated) throw new HttpError(409, 'This order has already been reviewed')

  res.status(201).json({
    review: {
      rating: updated.rating,
      review: updated.review,
      reviewedAt: updated.reviewedAt,
    },
  })
}

// M2.4: name, phone, area and dietary needs
export async function updateCustomerProfile(req, res) {
  req.user.set(req.body)
  await req.user.save()
  res.json({ user: req.user })
}

export async function changeCustomerPassword(req, res) {
  const user = await User.findById(req.user._id).select('+passwordHash')
  if (!(await user.checkPassword(req.body.currentPassword))) {
    throw new HttpError(400, 'Your current password is incorrect', { currentPassword: 'Your current password is incorrect' })
  }
  await user.setPassword(req.body.newPassword)
  await user.save()
  res.json({ message: 'Password changed' })
}
