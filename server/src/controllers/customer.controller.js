import mongoose from 'mongoose'
import { Order } from '../models/Order.js'
import { Listing } from '../models/Listing.js'
import { PartnerPickupSlot } from '../models/PartnerPickupSlot.js'
import { User } from '../models/User.js'
import { HttpError } from '../utils/httpError.js'
import { REVIEW_WINDOW_MS, getReviewEligibility } from '../utils/orderReviews.js'
import { calculateOrderSavings } from '../utils/orderSavings.js'

function customerOrderResponse(order, now) {
  const { canReview, reviewWindowEndsAt } = getReviewEligibility(order, now)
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
    pickupAt: order.pickupAt,
    completedAt: order.completedAt,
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
    .populate('listing', 'originalPrice')
    .populate('items.listing', 'itemName originalPrice')
    .lean()

  res.json({ orders: orders.map((order) => customerOrderResponse(order, now)) })
}

export async function cancelCustomerOrder(req, res) {
  const session = await mongoose.startSession()
  let cancelledOrder
  try {
    await session.withTransaction(async () => {
      const now = new Date()
      const order = await Order.findOne({ _id: req.params.id, customer: req.user._id }).session(session)
      if (!order) throw new HttpError(404, 'Order not found')
      if (order.status !== 'active') throw new HttpError(409, 'Only awaiting reservations can be cancelled')
      if (order.pickupAt.getTime() - now.getTime() < 60 * 60 * 1000) {
        throw new HttpError(409, 'Reservations can be cancelled until 1 hour before pickup')
      }

      const items = order.items?.length
        ? order.items
        : [{ listing: order.listing, quantity: order.quantity }]
      for (const item of items) {
        const listing = await Listing.findById(item.listing).session(session)
        if (!listing) continue
        listing.quantity += item.quantity
        if (listing.status === 'soldOut' && listing.pickupEnd > now) {
          listing.status = 'active'
          listing.closedAt = undefined
        }
        await listing.save({ session })
      }

      order.status = 'cancelled'
      await order.save({ session })

      // One customer occupies one shared shop slot even if their cart made several orders.
      const remainingAtSlot = await Order.exists({
        _id: { $ne: order._id },
        customer: order.customer,
        partner: order.partner,
        pickupAt: order.pickupAt,
        status: { $in: ['active', 'confirmed'] },
      }).session(session)
      if (!remainingAtSlot) {
        await PartnerPickupSlot.updateOne(
          { partner: order.partner, startsAt: order.pickupAt, reservedCount: { $gt: 0 } },
          { $inc: { reservedCount: -1 } },
          { session },
        )
      }
      cancelledOrder = order
    })
  } finally {
    await session.endSession()
  }
  res.json({ order: { id: cancelledOrder._id, status: cancelledOrder.status } })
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
