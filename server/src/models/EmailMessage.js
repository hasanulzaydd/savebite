import mongoose from 'mongoose'

const emailMessageSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
  kind: { type: String, enum: ['pickup-reminder', 'test'], required: true },
  from: { type: String, required: true },
  to: { type: String, required: true },
  subject: { type: String, required: true },
  text: { type: String, required: true },
  html: { type: String, required: true },
  delivery: { type: String, enum: ['simulated', 'sent'], required: true },
}, { timestamps: true })

emailMessageSchema.index({ user: 1, createdAt: -1 })
emailMessageSchema.index({ order: 1, kind: 1 })

export const EmailMessage = mongoose.model('EmailMessage', emailMessageSchema)
