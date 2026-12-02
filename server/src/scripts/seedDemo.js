// Creates simple demo accounts for every type of user, or resets them to this state if they exist.
// Local / test databases only. The shared password comes from DEMO_PASSWORD in server/.env,
// so it is never in git; the accounts are listed in DEMO_ACCOUNTS.md (git-ignored).
// Usage: npm run seed:demo
import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import { User } from '../models/User.js'
import { Partner } from '../models/Partner.js'

const PASSWORD = process.env.DEMO_PASSWORD

const ACCOUNTS = [
  { email: 'admin@savebite.test', name: 'Demo Admin', phone: '01700000001', role: 'admin' },
  { email: 'customer@savebite.test', name: 'Demo Customer', phone: '01700000002', role: 'customer' },
  { email: 'blocked@savebite.test', name: 'Blocked Customer', phone: '01700000003', role: 'customer', status: 'blocked' },
  {
    email: 'partner@savebite.test', name: 'Demo Partner', phone: '01700000004', role: 'partner',
    business: { businessName: 'Demo Bakery', businessType: 'bakery', area: 'Dhanmondi', tradeLicenseNumber: 'DEMO-0001', approvalStatus: 'approved' },
  },
  {
    email: 'pending@savebite.test', name: 'Pending Partner', phone: '01700000005', role: 'partner',
    business: { businessName: 'Pending Cafe', businessType: 'cafe', area: 'Gulshan', tradeLicenseNumber: 'DEMO-0002', approvalStatus: 'pending' },
  },
  {
    email: 'rejected@savebite.test', name: 'Rejected Partner', phone: '01700000006', role: 'partner',
    business: {
      businessName: 'Rejected Restaurant', businessType: 'restaurant', area: 'Mirpur', tradeLicenseNumber: 'DEMO-0003', approvalStatus: 'rejected',
      rejectionReason: 'The trade licence number does not match the business name.',
    },
  },
]

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to create demo accounts with public passwords in production')
  process.exit(1)
}
if (!process.env.MONGODB_URI || !PASSWORD) {
  console.error('Set MONGODB_URI and DEMO_PASSWORD in server/.env first')
  process.exit(1)
}
if (PASSWORD.length < 8) {
  console.error('DEMO_PASSWORD must be at least 8 characters')
  process.exit(1)
}

await connectDB(process.env.MONGODB_URI)

let admin
for (const a of ACCOUNTS) {
  const user = (await User.findOne({ email: a.email })) || new User({ email: a.email })
  user.set({ name: a.name, phone: a.phone, role: a.role, status: a.status || 'active', plan: 'free' })
  await user.setPassword(PASSWORD)
  await user.save()
  if (a.role === 'admin') admin = user

  if (a.business) {
    const decided = a.business.approvalStatus !== 'pending'
    await Partner.findOneAndUpdate(
      { user: user._id },
      {
        user: user._id,
        address: `House 1, Road 1, ${a.business.area}, Dhaka`,
        rejectionReason: '',
        submittedAt: new Date(),
        reviewedBy: decided ? admin._id : null,
        reviewedAt: decided ? new Date() : null,
        ...a.business,
      },
      { upsert: true, setDefaultsOnInsert: true },
    )
  }
  console.log(`${a.email.padEnd(24)} ${a.role}${a.status ? ` (${a.status})` : ''}${a.business ? ` (${a.business.approvalStatus})` : ''}`)
}

console.log('\nAll demo accounts use DEMO_PASSWORD from server/.env')
await mongoose.disconnect()
