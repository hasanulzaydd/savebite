import mongoose from 'mongoose'

const pickupSlotSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    startsAt: { type: Date, required: true },
    capacity: { type: Number, required: true, min: 1 },
    reservedCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
)

pickupSlotSchema.index({ listing: 1, startsAt: 1 }, { unique: true })

export const PickupSlot = mongoose.model('PickupSlot', pickupSlotSchema)
