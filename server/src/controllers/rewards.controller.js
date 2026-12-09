import { getRewardSummary, redeemPoints } from '../services/rewards.js'

// GET /api/customer/rewards
export async function getRewards(req, res) {
  res.json(await getRewardSummary(req.user))
}

// POST /api/customer/rewards/redeem  { points }
export async function redeemRewards(req, res) {
  const { voucher, balance } = await redeemPoints(req.user._id, req.body.points)
  res.status(201).json({
    balance,
    voucher: { id: voucher._id, code: voucher.code, points: voucher.points, value: voucher.value, status: voucher.status },
  })
}
