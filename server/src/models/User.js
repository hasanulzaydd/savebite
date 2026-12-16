import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { ALLERGENS } from './Listing.js'
import { hasActivePlus } from '../services/subscription.js'

export const ROLES = ['customer', 'partner', 'admin']

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'customer' },
    // 'blocked' is set by the admin when fraud is confirmed
    status: { type: String, enum: ['active', 'blocked'], default: 'active' },
    blockedAt: Date,
    blockReason: { type: String, trim: true },
    plan: { type: String, enum: ['free', 'plus'], default: 'free' },
    subscription: {
      billingCycle: {
        type: String,
        enum: ['monthly', 'yearly'],
        default: null,
      },
      startedAt: {
        type: Date,
        default: null,
      },
      expiresAt: {
        type: Date,
        default: null,
      },
    },
    rewardPoints: { type: Number, min: 0, default: 0 },
    emailRemindersEnabled: { type: Boolean, default: true },
    // M2.4 customer profile
    area: { type: String, default: '', trim: true },
    dietaryPreferences: {
      vegetarian: { type: Boolean, default: false },
      halal: { type: Boolean, default: false },
      allergens: { type: [{ type: String, enum: ALLERGENS }], default: [] },
    },
  },
  { timestamps: true },
)

userSchema.methods.setPassword = async function (password) {
  this.passwordHash = await bcrypt.hash(password, 10)
}

userSchema.methods.checkPassword = function (password) {
  return bcrypt.compare(password, this.passwordHash)
}

userSchema.methods.toJSON = function () {
  const { _id, name, email, phone, role, status, subscription, area, createdAt, emailRemindersEnabled } = this
  const { vegetarian = false, halal = false, allergens = [] } = this.dietaryPreferences ?? {}

  const plan = hasActivePlus(this) ? 'plus' : 'free'

  return {
    id: _id,
    name,
    email,
    phone,
    role,
    status,
    plan,
    subscription,
    area,
    emailRemindersEnabled: emailRemindersEnabled ?? true,
    createdAt,
    dietaryPreferences: { vegetarian, halal, allergens: [...allergens] },
  }
}

export const User = mongoose.model('User', userSchema)
