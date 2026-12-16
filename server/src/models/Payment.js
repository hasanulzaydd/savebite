
import mongoose from 'mongoose'

const paymentSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    billingCycle: {
      type: String,
      enum: ['monthly', 'yearly'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    currency: {
      type: String,
      enum: ['BDT'],
      default: 'BDT',
    },
    method: {
      type: String,
      enum: ['bkash'],
      default: 'bkash',
    },
    status: {
      type: String,
      enum: ['pending', 'successful', 'failed', 'cancelled'],
      default: 'pending',
    },
    // Older simulation records have no merchant invoice.
    invoiceNumber: {
      type: String,
      unique: true,
      sparse: true,
      immutable: true,
    },
    paymentId: {
      type: String,
      unique: true,
      sparse: true,
    },
    transactionId: {
      type: String,
      unique: true,
      sparse: true,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    receiptSent: {
      type: Boolean,
      default: false,
    },
    receiptSentAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
)

export const Payment = mongoose.model('Payment', paymentSchema)
