import mongoose from 'mongoose'

export const LISTING_STATUSES = ['active', 'paused', 'expired', 'soldOut']

const listingSchema = new mongoose.Schema(
  {
    partner: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    itemName: { type: String, required: true, trim: true },
    photoUrl: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, required: true, min: 0.01 },
    discountPercent: { type: Number, required: true, min: 1, max: 99 },
    salePrice: { type: Number, required: true, min: 0.01 },
    expiryDate: Date,
    pickupStart: { type: Date, required: true },
    pickupEnd: { type: Date, required: true, index: true },
    pickupSlotMinutes: { type: Number, enum: [15, 30], default: 15 },
    maxCustomersPerSlot: { type: Number, required: true, min: 1 },
    firstReservedAt: Date,
    status: { type: String, enum: LISTING_STATUSES, default: 'active', index: true },
    closedAt: Date,
  },
  { timestamps: true },
)

listingSchema.index({ status: 1, pickupEnd: 1, quantity: 1 })

export const Listing = mongoose.model('Listing', listingSchema)
