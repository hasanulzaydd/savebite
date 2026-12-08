import mongoose from 'mongoose'

export const LISTING_STATUSES = ['active', 'paused', 'expired', 'soldOut']
export const LISTING_CATEGORIES = ['bakery', 'meals', 'snacks', 'groceries', 'dairy', 'beverages', 'other']
export const DIET_TYPES = ['veg', 'non-veg']
export const ALLERGENS = ['nuts', 'dairy', 'gluten', 'eggs', 'seafood']

const listingSchema = new mongoose.Schema(
  {
    partner: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    itemName: { type: String, required: true, trim: true },
    // M1.2 search filters. Older listings have neither field; reads treat them as 'other' / 'non-veg'.
    category: { type: String, enum: LISTING_CATEGORIES, default: 'other', index: true },
    dietType: { type: String, enum: DIET_TYPES, default: 'non-veg', index: true },
    // M2.4: what the food contains, for customers' allergen warnings and halal matching
    allergens: { type: [{ type: String, enum: ALLERGENS }], default: [] },
    halal: { type: Boolean, default: false },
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
listingSchema.index({ itemName: 1 })

export const Listing = mongoose.model('Listing', listingSchema)
