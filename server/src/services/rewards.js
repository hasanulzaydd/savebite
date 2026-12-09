import { randomBytes } from 'node:crypto'
import { RewardTransaction } from '../models/RewardTransaction.js'
import { getSettings } from '../models/Settings.js'
import { User } from '../models/User.js'
import { Voucher } from '../models/Voucher.js'
import { HttpError } from '../utils/httpError.js'
import {
  BONUS_PICKUPS,
  BONUS_POINTS,
  BONUS_WINDOW_DAYS,
  BONUS_WINDOW_MS,
  POINTS_PER_PICKUP,
  REDEEM_STEP,
  bonusDue,
  pickupsTowardBonus,
  redeemProblem,
  voucherValue,
} from '../utils/rewardRules.js'

const isDuplicateKey = (error) => error?.code === 11000

// Called when a partner marks an order picked up. Plus customers earn points; free customers earn none.
// Safe to call twice for the same order: the unique ledger index makes the second call do nothing.
export async function awardPickupPoints(order) {
  const customer = await User.findById(order.customer).select('plan').lean()
  if (!customer || customer.plan !== 'plus') return 0

  try {
    await RewardTransaction.create({
      customer: customer._id,
      type: 'pickup',
      points: POINTS_PER_PICKUP,
      order: order._id,
      note: 'Completed pickup',
    })
  } catch (error) {
    if (isDuplicateKey(error)) return 0
    throw error
  }
  let earned = POINTS_PER_PICKUP

  const now = new Date()
  const [lastBonus, recentPickups] = await Promise.all([
    RewardTransaction.findOne({ customer: customer._id, type: 'bonus' }).sort({ createdAt: -1 }).select('createdAt').lean(),
    RewardTransaction.find({
      customer: customer._id,
      type: 'pickup',
      createdAt: { $gt: new Date(now.getTime() - BONUS_WINDOW_MS) },
    }).select('createdAt').lean(),
  ])
  if (bonusDue(recentPickups.map((pickup) => pickup.createdAt), lastBonus?.createdAt, now)) {
    try {
      await RewardTransaction.create({
        customer: customer._id,
        type: 'bonus',
        points: BONUS_POINTS,
        order: order._id,
        note: `${BONUS_PICKUPS} pickups within ${BONUS_WINDOW_DAYS} days`,
      })
      earned += BONUS_POINTS
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
    }
  }

  await User.updateOne({ _id: customer._id }, { $inc: { rewardPoints: earned } })
  return earned
}

// A voucher goes back to the customer when the order it was used on is cancelled or rejected.
export async function releaseVoucherForOrder(orderId, session) {
  await Voucher.updateOne(
    { usedOrder: orderId, status: 'used' },
    { $set: { status: 'available' }, $unset: { usedAt: 1, usedOrder: 1 } },
    { session },
  )
}

function newVoucherCode() {
  return `SB-${randomBytes(4).toString('hex').toUpperCase()}`
}

export async function redeemPoints(userId, points) {
  const [user, settings] = await Promise.all([User.findById(userId), getSettings()])
  if (user.plan !== 'plus') throw new HttpError(403, 'Reward points are part of the Plus plan')
  const problem = redeemProblem(points, user.rewardPoints, settings.rewardTakaPer100Points)
  if (problem) throw new HttpError(400, problem, { points: problem })

  // One atomic update, so two quick requests cannot spend the same points twice.
  const charged = await User.findOneAndUpdate(
    { _id: userId, rewardPoints: { $gte: points } },
    { $inc: { rewardPoints: -points } },
    { new: true },
  )
  if (!charged) throw new HttpError(409, 'You do not have enough points', { points: 'You do not have enough points' })

  let voucher
  try {
    voucher = await Voucher.create({
      customer: userId,
      code: newVoucherCode(),
      points,
      value: voucherValue(points, settings.rewardTakaPer100Points),
      ratePer100: settings.rewardTakaPer100Points,
    })
    await RewardTransaction.create({
      customer: userId,
      type: 'redeem',
      points: -points,
      voucher: voucher._id,
      note: `Converted to voucher ${voucher.code}`,
    })
  } catch (error) {
    // Give the points back if the voucher could not be saved.
    await User.updateOne({ _id: userId }, { $inc: { rewardPoints: points } })
    if (voucher) await Voucher.deleteOne({ _id: voucher._id })
    throw error
  }
  return { voucher, balance: charged.rewardPoints }
}

export async function getRewardSummary(user) {
  const now = new Date()
  const [settings, vouchers, history, lastBonus, recentPickups] = await Promise.all([
    getSettings(),
    Voucher.find({ customer: user._id }).sort({ createdAt: -1 }).limit(50).lean(),
    RewardTransaction.find({ customer: user._id }).sort({ createdAt: -1 }).limit(30).lean(),
    RewardTransaction.findOne({ customer: user._id, type: 'bonus' }).sort({ createdAt: -1 }).select('createdAt').lean(),
    RewardTransaction.find({
      customer: user._id,
      type: 'pickup',
      createdAt: { $gt: new Date(now.getTime() - BONUS_WINDOW_MS) },
    }).select('createdAt').lean(),
  ])
  const fresh = await User.findById(user._id).select('rewardPoints plan').lean()

  return {
    eligible: fresh.plan === 'plus',
    balance: fresh.rewardPoints || 0,
    rules: {
      pointsPerPickup: POINTS_PER_PICKUP,
      bonusPoints: BONUS_POINTS,
      bonusPickups: BONUS_PICKUPS,
      bonusWindowDays: BONUS_WINDOW_DAYS,
      redeemStep: REDEEM_STEP,
      takaPer100Points: settings.rewardTakaPer100Points,
    },
    bonusProgress: {
      pickups: pickupsTowardBonus(recentPickups.map((pickup) => pickup.createdAt), lastBonus?.createdAt, now),
      needed: BONUS_PICKUPS,
    },
    vouchers: vouchers.map((voucher) => ({
      id: voucher._id,
      code: voucher.code,
      points: voucher.points,
      value: voucher.value,
      status: voucher.status,
      createdAt: voucher.createdAt,
      usedAt: voucher.usedAt,
    })),
    history: history.map((entry) => ({
      id: entry._id,
      type: entry.type,
      points: entry.points,
      note: entry.note,
      createdAt: entry.createdAt,
    })),
  }
}
