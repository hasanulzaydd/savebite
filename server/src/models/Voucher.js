import mongoose from 'mongoose'

export const VOUCHER_STATUSES = ['available', 'used']

// A discount voucher bought with reward points. `value` and `ratePer100` are copied from the admin's
// settings when it is created, so later rate changes never alter an existing voucher.
const voucherSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    code: { type: String, required: true, unique: true },
    points: { type: Number, required: true, min: 1 },
    value: { type: Number, required: true, min: 0.01 },
    ratePer100: { type: Number, required: true, min: 0 },
    status: { type: String, enum: VOUCHER_STATUSES, default: 'available', index: true },
    usedAt: Date,
    usedOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
  },
  { timestamps: true },
)

export const Voucher = mongoose.model('Voucher', voucherSchema)
