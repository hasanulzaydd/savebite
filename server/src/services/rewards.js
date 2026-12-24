//Rewards points BE (SK)

import { Order } from '../models/Order.js'
import { RewardTransaction } from '../models/RewardTransaction.js'
import { User } from '../models/User.js'
import { REWARD_WINDOW_MS, shouldAwardWeeklyBonus } from '../utils/rewardRules.js'
import { hasActivePlus } from './subscription.js'

//Change points earned or bonus conditions
export async function awardCompletedPickup(order, completedAt, session) {
  const customer = await User.findById(order.customer).session(session)
  if (!hasActivePlus(customer, completedAt)) {
    return { pointsEarned: 0, bonusEarned: 0 }
  }

  await User.updateOne({ _id: customer._id }, { $inc: { rewardPoints: 10 } }, { session })
  await RewardTransaction.create([{
    customer: customer._id,
    order: order._id,
    kind: 'pickup',
    pointsDelta: 10,
    note: 'Completed pickup',
  }], { session })

  const windowStart = new Date(completedAt.getTime() - REWARD_WINDOW_MS)
  const completedCount = await Order.countDocuments({
    customer: customer._id,
    status: 'completed',
    completedAt: { $gte: windowStart, $lte: completedAt },
  }).session(session)
  const lastBonus = await RewardTransaction.findOne({
    customer: customer._id,
    kind: 'weeklyBonus',
  }).sort({ createdAt: -1 }).select('createdAt').session(session)

  if (!shouldAwardWeeklyBonus(completedCount, lastBonus?.createdAt, completedAt)) {
    return { pointsEarned: 10, bonusEarned: 0 }
  }

  await User.updateOne({ _id: customer._id }, { $inc: { rewardPoints: 20 } }, { session })
  await RewardTransaction.create([{
    customer: customer._id,
    order: order._id,
    kind: 'weeklyBonus',
    pointsDelta: 20,
    note: 'Three completed pickups within seven days',
  }], { session })
  return { pointsEarned: 10, bonusEarned: 20 }
}
