import mongoose from 'mongoose'

export const REWARD_TYPES = ['pickup', 'bonus', 'redeem', 'adjustment']

// One row per change to a customer's points. User.rewardPoints is the running balance.
const rewardTransactionSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: REWARD_TYPES, required: true },
    points: { type: Number, required: true }, // positive when earned, negative when converted
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    voucher: { type: mongoose.Schema.Types.ObjectId, ref: 'Voucher' },
    note: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true },
)

// A completed order can earn its pickup points and its bonus only once, even if the request is repeated.
rewardTransactionSchema.index(
  { order: 1, type: 1 },
  { unique: true, partialFilterExpression: { order: { $exists: true }, type: { $in: ['pickup', 'bonus'] } } },
)
rewardTransactionSchema.index({ customer: 1, type: 1, createdAt: -1 })

export const RewardTransaction = mongoose.model('RewardTransaction', rewardTransactionSchema)
