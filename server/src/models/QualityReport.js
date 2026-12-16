import mongoose from 'mongoose'

export const REPORT_CATEGORIES = ['spoiled', 'wrongItem', 'missingItem', 'damagedPackaging', 'other']
export const REPORT_STATUSES = ['pending', 'replied', 'upheld', 'rejected']
export const REPORT_DECISIONS = ['refund', 'warning', 'reject']
export const REFUND_STATUSES = ['none', 'approved', 'completed']
export const REPORT_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_REPORT_PHOTO_BYTES = 2 * 1024 * 1024

const qualityReportSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    partner: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true },
    category: { type: String, enum: REPORT_CATEGORIES, required: true },
    description: { type: String, trim: true, minlength: 10, maxlength: 500, required: true },

    // Only the authorized evidence endpoint should explicitly select the photo.
    photo: {
      type: Buffer,
      required: true,
      select: false,
      validate: {
        validator: value => value.length > 0 && value.length <= MAX_REPORT_PHOTO_BYTES,
        message: 'Provide a non-empty photo up to 2 MB',
      },
    },
    photoContentType: { type: String, enum: REPORT_PHOTO_TYPES, required: true },

    status: { type: String, enum: REPORT_STATUSES, default: 'pending' },
    partnerReply: { type: String, trim: true, maxlength: 500 },
    partnerRepliedAt: Date,
    decision: { type: String, enum: REPORT_DECISIONS },
    adminNote: { type: String, trim: true, maxlength: 500 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,

    // Approval records an obligation. Completion records confirmed manual repayment.
    refundAmount: { type: Number, min: 0, default: 0, validate: Number.isFinite },
    refundStatus: { type: String, enum: REFUND_STATUSES, default: 'none' },
    refundedAt: Date,
  },
  { timestamps: true },
)

qualityReportSchema.index({ customer: 1, createdAt: -1 })
qualityReportSchema.index({ partner: 1, createdAt: -1 })
qualityReportSchema.index({ partner: 1, status: 1, reviewedAt: -1 })
qualityReportSchema.index({ status: 1, createdAt: -1 })

export const QualityReport = mongoose.model('QualityReport', qualityReportSchema)
