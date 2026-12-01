// Creates the admin account from ADMIN_* variables in .env, or resets its password if it exists.
// Usage: npm run seed:admin
import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import { User } from '../models/User.js'

const { MONGODB_URI, ADMIN_NAME = 'SaveBite Admin', ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_PHONE = '01700000000' } = process.env

if (!MONGODB_URI || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set MONGODB_URI, ADMIN_EMAIL and ADMIN_PASSWORD in server/.env first')
  process.exit(1)
}
if (ADMIN_PASSWORD.length < 8) {
  console.error('ADMIN_PASSWORD must be at least 8 characters')
  process.exit(1)
}

await connectDB(MONGODB_URI)

const email = ADMIN_EMAIL.trim().toLowerCase()
let admin = await User.findOne({ email })
const existed = Boolean(admin)
if (!admin) admin = new User({ name: ADMIN_NAME, email, phone: ADMIN_PHONE })
admin.role = 'admin'
admin.status = 'active'
await admin.setPassword(ADMIN_PASSWORD)
await admin.save()

console.log(existed ? `Updated admin ${email}` : `Created admin ${email}`)
await mongoose.disconnect()
