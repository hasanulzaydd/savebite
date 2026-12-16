import mongoose from 'mongoose'

export const FRAUD_REASONS = ['noShows', 'cancellations']
export const FRAUD_FLAG_STATUSES = ['open', 'blocked', 'dismissed']

// M3.4: raised automatically when a customer passes a no-show or cancellation limit.
// The admin reviews it and either blocks the account or dismisses the flag.
const fraudFlagSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reasons: { type: [{ type: String, enum: FRAUD_REASONS }], required: true },
    // Counts and limits at the moment the flag was raised
    noShowCount: { type: Number, required: true },
    cancellationCount: { type: Number, required: true },
    noShowLimit: { type: Number, required: true },
    cancellationLimit: { type: Number, required: true },
    windowDays: { type: Number, required: true },
    status: { type: String, enum: FRAUD_FLAG_STATUSES, default: 'open', index: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    reviewNote: { type: String, trim: true },
  },
  { timestamps: true },
)

// At most one open flag per customer, even if two events land at the same moment.
fraudFlagSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { status: 'open' }, name: 'one_open_flag_per_user' })

fraudFlagSchema.index({ user: 1, createdAt: -1 })

export const FraudFlag = mongoose.model('FraudFlag', fraudFlagSchema)
