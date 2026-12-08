import mongoose from 'mongoose'

const partnerPickupSlotSchema = new mongoose.Schema(
  {
    partner: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true },
    startsAt: { type: Date, required: true },
    capacity: { type: Number, required: true, min: 1 },
    reservedCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
)

partnerPickupSlotSchema.index({ partner: 1, startsAt: 1 }, { unique: true })

export const PartnerPickupSlot = mongoose.model('PartnerPickupSlot', partnerPickupSlotSchema)
