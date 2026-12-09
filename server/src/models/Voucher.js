import mongoose from 'mongoose'

const voucherSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    code: { type: String, required: true, unique: true },
    pointsSpent: { type: Number, required: true, min: 1 },
    amount: { type: Number, required: true, min: 0.01 },
    takaPer100Points: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['available', 'redeemed'], default: 'available', index: true },
    redeemedOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    redeemedAt: Date,
  },
  { timestamps: true },
)

voucherSchema.index({ customer: 1, status: 1, createdAt: -1 })

export const Voucher = mongoose.model('Voucher', voucherSchema)
