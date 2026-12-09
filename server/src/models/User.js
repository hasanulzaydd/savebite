import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { ALLERGENS } from './Listing.js'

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
    plan: { type: String, enum: ['free', 'plus'], default: 'free' },
    // M3.3 reward points balance (the history is in RewardTransaction)
    rewardPoints: { type: Number, default: 0, min: 0 },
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
  const { _id, name, email, phone, role, status, plan, area, createdAt } = this
  const { vegetarian = false, halal = false, allergens = [] } = this.dietaryPreferences ?? {}
  return {
    id: _id, name, email, phone, role, status, plan, area, createdAt,
    dietaryPreferences: { vegetarian, halal, allergens: [...allergens] },
  }
}

export const User = mongoose.model('User', userSchema)
