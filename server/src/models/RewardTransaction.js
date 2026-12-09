import mongoose from 'mongoose'

const rewardTransactionSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    voucher: { type: mongoose.Schema.Types.ObjectId, ref: 'Voucher' },
    kind: { type: String, enum: ['pickup', 'weeklyBonus', 'conversion'], required: true },
    pointsDelta: { type: Number, required: true },
    note: { type: String, required: true },
  },
  { timestamps: true },
)

rewardTransactionSchema.index(
  { order: 1, kind: 1 },
  { unique: true, partialFilterExpression: { order: { $type: 'objectId' } } },
)
rewardTransactionSchema.index({ customer: 1, createdAt: -1 })

export const RewardTransaction = mongoose.model('RewardTransaction', rewardTransactionSchema)
