// MERGE these fields into your existing Order model (do not create a duplicate model).
const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    partner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },

    itemName: String,            // snapshot, so history survives listing edits/deletion
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: Number,
    totalPrice: Number,

    pickupCode: { type: String, required: true },   // 6-digit code
    pickupStart: { type: Date, required: true },    // snapshot of listing pickup window
    pickupEnd: { type: Date, required: true },

    status: {
      type: String,
      enum: ['Active', 'Completed', 'No-Show', 'Cancelled'],
      default: 'Active',
      index: true,
    },

    // ---- NEW fields for this feature ----
    cancelledAt: Date,
    cancelReason: { type: String, maxlength: 200 },
  },
  { timestamps: true }
);

orderSchema.index({ customer: 1, status: 1, createdAt: -1 });

module.exports = mongoose.models.Order || mongoose.model('Order', orderSchema);
