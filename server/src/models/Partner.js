import mongoose from 'mongoose'

export const BUSINESS_TYPES = ['restaurant', 'bakery', 'cafe', 'other']
export const APPROVAL_STATUSES = ['pending', 'approved', 'rejected']

const partnerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    businessName: { type: String, required: true, trim: true },
    businessType: { type: String, enum: BUSINESS_TYPES, required: true },
    address: { type: String, required: true, trim: true },
    area: { type: String, required: true, trim: true },
    tradeLicenseNumber: { type: String, required: true, unique: true, trim: true },
    approvalStatus: { type: String, enum: APPROVAL_STATUSES, default: 'pending', index: true },
    rejectionReason: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

export const Partner = mongoose.model('Partner', partnerSchema)
