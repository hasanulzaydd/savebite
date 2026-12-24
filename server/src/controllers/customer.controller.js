//order History BE (SK)
//Rewards points BE (SK)

import mongoose from 'mongoose'
import { randomBytes } from 'node:crypto'
import { QualityReport } from '../models/QualityReport.js'
import { canReportOrder, REPORT_WINDOW_MS } from '../utils/qualityReportRules.js'
import { Order } from '../models/Order.js'
import { Listing } from '../models/Listing.js'
import { PartnerPickupSlot } from '../models/PartnerPickupSlot.js'
import { User } from '../models/User.js'
import { RewardTransaction } from '../models/RewardTransaction.js'
import { Voucher } from '../models/Voucher.js'
import { getSettings } from '../models/Settings.js'
import { hasActivePlus } from '../services/subscription.js'
import { voucherValueForPoints } from '../utils/rewardRules.js'
import { HttpError } from '../utils/httpError.js'
import { createNotification } from '../services/notifications.js'
import { emailOrderCancelled } from '../services/email.js'
import { runFraudCheck } from '../services/fraud.js'
import { REVIEW_WINDOW_MS, getReviewEligibility } from '../utils/orderReviews.js'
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
    subtotalPrice: order.subtotalPrice ?? order.totalPrice ?? order.unitPrice * order.quantity,
    serviceFee: order.serviceFee ?? 0,
    packagingFee: order.packagingFee ?? 0,
    voucherDiscount: order.voucherDiscount ?? 0,
    totalSavings: order.totalSavings ?? calculateOrderSavings(items),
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

//	Change which order fields are returned from order history
export async function listCustomerOrders(req, res) {
  const now = new Date()
  const orders = await Order.find({ customer: req.user._id })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('partner', 'businessName businessType photoUrl area')
    .populate('listing', 'itemName originalPrice')
    .populate('items.listing', 'itemName originalPrice')
    .lean()

  const reports = await QualityReport.find({
    customer: req.user._id, order: { $in: orders.map(order => order._id) },
  }).select('order status refundStatus').lean()
  const byOrder = new Map(reports.map(report => [String(report.order), report]))

  res.json({ orders: orders.map(order => {
    const report = byOrder.get(String(order._id))
    return {
      ...customerOrderResponse(order, now),
      canReport: !report && canReportOrder(order, now),
      reportDeadline: order.completedAt ? new Date(order.completedAt.getTime() + REPORT_WINDOW_MS) : null,
      qualityReport: report ? { id: report._id, status: report.status, refundStatus: report.refundStatus } : null,
    }
  }) })
}

//Change cancellation behavior   Cancels an order and restores listing quantity, pickup capacity, and voucher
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
        { returnDocument: 'after', session },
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
          { returnDocument: 'after', session },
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
        { returnDocument: 'after', session },
      )
      if (!pickupSlot) throw new HttpError(409, 'The reserved pickup capacity could not be released')

      if (order.voucher) {
        const voucher = await Voucher.findOneAndUpdate(
          { _id: order.voucher, customer: req.user._id, status: 'redeemed', redeemedOrder: order._id },
          { $set: { status: 'available' }, $unset: { redeemedOrder: 1, redeemedAt: 1 } },
          { returnDocument: 'after', session },
        )
        if (!voucher) throw new HttpError(409, 'The voucher could not be returned')
      }
    })
  } finally {
    await session.endSession()
  }

  await createNotification({ userId: req.user._id, title: 'Reservation cancelled', message: 'Your reservation was cancelled successfully.' }).catch((error) => console.error('Could not create cancellation notification', error))
  emailOrderCancelled(cancelled._id, 'customer')
  await runFraudCheck(req.user._id)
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
    { returnDocument: 'after', runValidators: true },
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

export async function getCustomerRewards(req, res) {
  const [transactions, vouchers, settings] = await Promise.all([
    RewardTransaction.find({ customer: req.user._id }).sort({ createdAt: -1 }).limit(100).lean(),
    Voucher.find({ customer: req.user._id }).sort({ createdAt: -1 }).lean(),
    getSettings(),
  ])
  res.json({
    plan: hasActivePlus(req.user) ? 'plus' : 'free',
    points: req.user.rewardPoints ?? 0,
    takaPer100Points: settings.rewardTakaPer100Points,
    transactions,
    vouchers,
  })
}
// Change eligibility or response data
export async function convertRewardPoints(req, res) {
  if (!hasActivePlus(req.user)) {
    throw new HttpError(403, 'An active Plus subscription is required to convert reward points')
  }
  const settings = await getSettings()
  const amount = voucherValueForPoints(req.body.points, settings.rewardTakaPer100Points)
  if (amount < 0.01) throw new HttpError(409, 'The current reward rate does not create a voucher value')

  const session = await mongoose.startSession()
  let voucher
  try {
    await session.withTransaction(async () => {
      const customer = await User.findOneAndUpdate(
        {
          _id: req.user._id,
          plan: 'plus',
          'subscription.expiresAt': { $gt: new Date() },
          rewardPoints: { $gte: req.body.points },
        },
        { $inc: { rewardPoints: -req.body.points } },
        { returnDocument: 'after', session },
      )
      if (!customer) {
        throw new HttpError(409, 'Insufficient reward points or inactive Plus subscription')
      }

      voucher = new Voucher({
        customer: customer._id,
        code: randomBytes(6).toString('hex').toUpperCase(),
        pointsSpent: req.body.points,
        amount,
        takaPer100Points: settings.rewardTakaPer100Points,
      })
      await voucher.save({ session })
      await RewardTransaction.create([{
        customer: customer._id,
        voucher: voucher._id,
        kind: 'conversion',
        pointsDelta: -req.body.points,
        note: `Converted ${req.body.points} points into a ৳${amount.toFixed(2)} voucher`,
      }], { session })
    })
  } finally {
    await session.endSession()
  }

  res.status(201).json({ voucher })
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
