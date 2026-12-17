import mongoose from 'mongoose'
import { FraudFlag, FRAUD_FLAG_STATUSES } from '../models/FraudFlag.js'
import { Order } from '../models/Order.js'
import { Listing } from '../models/Listing.js'
import { PartnerPickupSlot } from '../models/PartnerPickupSlot.js'
import { Voucher } from '../models/Voucher.js'
import { User } from '../models/User.js'
import { HttpError } from '../utils/httpError.js'
import { flagSummary } from '../services/fraud.js'
import { emailOrderCancelled } from '../services/email.js'

const USER_FIELDS = 'name email phone role status blockedAt blockReason createdAt'

function toUser(user) {
  return {
    id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role,
    status: user.status, blockedAt: user.blockedAt ?? null, blockReason: user.blockReason ?? null,
  }
}

function toFlag(flag) {
  return {
    id: flag._id,
    user: flag.user ? toUser(flag.user) : null,
    reasons: flag.reasons,
    summary: flagSummary(flag),
    noShowCount: flag.noShowCount,
    cancellationCount: flag.cancellationCount,
    noShowLimit: flag.noShowLimit,
    cancellationLimit: flag.cancellationLimit,
    windowDays: flag.windowDays,
    status: flag.status,
    reviewedBy: flag.reviewedBy?.name ?? null,
    reviewedAt: flag.reviewedAt ?? null,
    reviewNote: flag.reviewNote ?? null,
    createdAt: flag.createdAt,
  }
}

async function blockUser(user, note, now) {
  user.status = 'blocked'
  user.blockedAt = now
  user.blockReason = note
  await user.save()
}

// A blocked customer can't log in to collect, so their upcoming reservations are cancelled:
// each order's food goes back on sale, its pickup-slot place is freed and its voucher is returned.
async function cancelUpcomingOrders(user, now) {
  if (user.role !== 'customer') return
  const orders = await Order.find({ customer: user._id, status: { $in: ['active', 'confirmed'] }, pickupAt: { $gt: now } })
  const notify = []
  for (const order of orders) {
    const session = await mongoose.startSession()
    try {
      await session.withTransaction(async () => {
        const cancelled = await Order.findOneAndUpdate(
          { _id: order._id, status: { $in: ['active', 'confirmed'] } },
          { $set: { status: 'cancelled', cancelledAt: now, cancelledByAdmin: true } },
          { session },
        )
        if (!cancelled) return // the partner acted on it in the meantime
        notify.push(order._id)
        const items = order.items?.length ? order.items : [{ listing: order.listing, quantity: order.quantity }]
        for (const item of items) {
          // Food from a listing that has since been closed or deleted stays off sale.
          await Listing.updateOne(
            { _id: item.listing, status: { $in: ['active', 'paused', 'soldOut'] }, pickupEnd: { $gt: now } },
            { $inc: { quantity: item.quantity } },
            { session },
          )
          await Listing.updateOne(
            { _id: item.listing, status: 'soldOut', pickupEnd: { $gt: now }, quantity: { $gt: 0 } },
            { $set: { status: 'active' }, $unset: { closedAt: 1 } },
            { session },
          )
        }
        await PartnerPickupSlot.updateOne(
          { partner: order.partner, startsAt: order.pickupAt, reservedCount: { $gt: 0 } },
          { $inc: { reservedCount: -1 } },
          { session },
        )
        if (order.voucher) {
          await Voucher.updateOne(
            { _id: order.voucher, status: 'redeemed', redeemedOrder: order._id },
            { $set: { status: 'available' }, $unset: { redeemedOrder: 1, redeemedAt: 1 } },
            { session },
          )
        }
      })
    } finally {
      await session.endSession()
    }
  }
  for (const orderId of notify) await emailOrderCancelled(orderId, 'admin')
}

// GET /api/admin/fraud-flags?status=open — newest first, with a count per status for the tabs
export async function listFraudFlags(req, res) {
  const status = FRAUD_FLAG_STATUSES.includes(req.query.status) ? req.query.status : 'open'
  const [flags, groups] = await Promise.all([
    FraudFlag.find({ status }).sort({ createdAt: -1 }).limit(100)
      .populate('user', USER_FIELDS).populate('reviewedBy', 'name'),
    FraudFlag.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ])
  const counts = Object.fromEntries(FRAUD_FLAG_STATUSES.map((key) => [key, 0]))
  for (const group of groups) counts[group._id] = group.n
  res.json({ flags: flags.map(toFlag), counts })
}

// GET /api/admin/fraud-flags/:id — the flag plus the customer's 20 most recent orders
export async function getFraudFlag(req, res) {
  const flag = await FraudFlag.findById(req.params.id).populate('user', USER_FIELDS).populate('reviewedBy', 'name')
  if (!flag) throw new HttpError(404, 'Flag not found')
  const orders = await Order.find({ customer: flag.user._id }).sort({ pickupAt: -1 }).limit(20)
    .populate('partner', 'businessName').select('status pickupAt cancelledAt completedAt totalPrice partner createdAt').lean()
  res.json({
    flag: toFlag(flag),
    orders: orders.map((order) => ({
      id: order._id, status: order.status, pickupAt: order.pickupAt, cancelledAt: order.cancelledAt ?? null,
      shop: order.partner?.businessName ?? 'Unknown shop', totalPrice: order.totalPrice ?? null,
    })),
  })
}

async function decideFlag(req, decision) {
  const now = new Date()
  const flag = await FraudFlag.findOneAndUpdate(
    { _id: req.params.id, status: 'open' },
    { $set: { status: decision, reviewedBy: req.user._id, reviewedAt: now, reviewNote: req.body.note } },
    { returnDocument: 'after' },
  )
  if (!flag) {
    if (!await FraudFlag.exists({ _id: req.params.id })) throw new HttpError(404, 'Flag not found')
    throw new HttpError(409, 'This flag has already been reviewed')
  }
  if (decision === 'blocked') {
    const user = await User.findById(flag.user)
    if (user.status !== 'blocked') {
      await blockUser(user, req.body.note, now)
      await cancelUpcomingOrders(user, now)
    }
  }
  await flag.populate('user', USER_FIELDS)
  await flag.populate('reviewedBy', 'name')
  return toFlag(flag)
}

// PATCH /api/admin/fraud-flags/:id/block  { note }
export async function blockFlaggedUser(req, res) {
  res.json({ flag: await decideFlag(req, 'blocked') })
}

// PATCH /api/admin/fraud-flags/:id/dismiss  { note }
export async function dismissFraudFlag(req, res) {
  res.json({ flag: await decideFlag(req, 'dismissed') })
}

// GET /api/admin/blocked-users
export async function listBlockedUsers(req, res) {
  const users = await User.find({ status: 'blocked' }).sort({ blockedAt: -1 }).select(USER_FIELDS)
  res.json({ users: users.map(toUser) })
}

async function findManagedUser(id) {
  const user = await User.findById(id)
  if (!user) throw new HttpError(404, 'Account not found')
  if (user.role === 'admin') throw new HttpError(403, 'Admin accounts cannot be blocked here')
  return user
}

// PATCH /api/admin/users/:id/block  { note } — any customer or partner, flagged or not
export async function blockAccount(req, res) {
  const user = await findManagedUser(req.params.id)
  if (user.status === 'blocked') throw new HttpError(409, 'This account is already blocked')
  const now = new Date()
  await blockUser(user, req.body.note, now)
  await cancelUpcomingOrders(user, now)
  // An open flag on the account is settled by this block.
  await FraudFlag.updateOne(
    { user: user._id, status: 'open' },
    { $set: { status: 'blocked', reviewedBy: req.user._id, reviewedAt: now, reviewNote: req.body.note } },
  )
  res.json({ user: toUser(user) })
}

// PATCH /api/admin/users/:id/unblock
export async function unblockAccount(req, res) {
  const user = await findManagedUser(req.params.id)
  if (user.status !== 'blocked') throw new HttpError(409, 'This account is not blocked')
  user.status = 'active'
  user.blockedAt = undefined
  user.blockReason = undefined
  await user.save()
  res.json({ user: toUser(user) })
}
