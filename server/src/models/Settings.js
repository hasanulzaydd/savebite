import mongoose from 'mongoose'

export const DEFAULT_CO2_PER_MEAL_KG = 2.5

// Platform parameters managed by the admin (M1.4). There is exactly one document.
// Later modules copy the values they use into the order / payment / voucher they create,
// so a change here never alters existing records.
const settingsSchema = new mongoose.Schema(
  {
    minDiscountPercent: { type: Number, default: 20 },
    maxQuantityPerOrder: { type: Number, default: 3 },
    serviceFeeFree: { type: Number, default: 10 },
    plusPriceMonthly: { type: Number, default: 100 },
    plusPriceYearly: { type: Number, default: 1080 },
    co2PerMealKg: { type: Number, default: DEFAULT_CO2_PER_MEAL_KG },
    rewardTakaPer100Points: { type: Number, default: 10 },
    // M3.4: a customer is flagged at this many no-shows or cancellations in 30 days
    fraudNoShowLimit: { type: Number, default: 3 },
    fraudCancellationLimit: { type: Number, default: 5 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

export const Settings = mongoose.model('Settings', settingsSchema)

// Returns the settings document, creating it with the defaults on first use.
// timestamps: false so a plain read doesn't move updatedAt ("last changed").
export function getSettings() {
  return Settings.findOneAndUpdate(
    {},
    {},
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, timestamps: false },
  ).populate('updatedBy', 'name')
}
