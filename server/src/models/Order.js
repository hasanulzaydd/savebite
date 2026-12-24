//order history BE (SK)
import mongoose from 'mongoose'

export const ORDER_STATUSES = ['active', 'confirmed', 'completed', 'rejected', 'noShow', 'cancelled']
//	Add a stored order field or another status     define order and mongobd allowed status

const orderItemSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0.01 },
    originalUnitPrice: { type: Number, min: 0 },
    packagingType: { type: String, enum: ['none', 'bag', 'foodBox'], default: 'none' },
    packagingFee: { type: Number, min: 0, default: 0 },
  },
  { _id: false },
)

const orderSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    partner: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0.01 },
    items: { type: [orderItemSchema], default: undefined },
    totalPrice: { type: Number, min: 0 },
    subtotalPrice: { type: Number, min: 0 },
    serviceFee: { type: Number, min: 0, default: 0 },
    packagingFee: { type: Number, min: 0, default: 0 },
    voucherDiscount: { type: Number, min: 0, default: 0 },
    voucher: { type: mongoose.Schema.Types.ObjectId, ref: 'Voucher' },
    totalSavings: { type: Number, min: 0, default: 0 },
    co2FactorKg: { type: Number, min: 0 }, // kg CO₂ per meal when ordered; missing on older orders
    pickupAt: { type: Date, required: true },
    pickupCode: { type: String, required: true, match: /^\d{6}$/ },
    status: { type: String, enum: ORDER_STATUSES, default: 'active', index: true },
    completedAt: Date,
    cancelledAt: Date,
    cancelledByAdmin: Boolean, // cancelled because the customer's account was blocked
    rating: { type: Number, min: 1, max: 5 },
    review: { type: String, trim: true, maxlength: 500 },
    reviewedAt: Date,
    reminderSentAt: Date,
    reminderEmailStatus: { type: String, enum: ['sent', 'simulated', 'failed'] },
  },
  { timestamps: true },
)

orderSchema.index({ partner: 1, status: 1, completedAt: 1 })
orderSchema.index({ listing: 1, pickupAt: 1, status: 1 })

export const Order = mongoose.model('Order', orderSchema)
