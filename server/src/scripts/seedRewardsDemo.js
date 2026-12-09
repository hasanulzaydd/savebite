// Gives the demo Plus customer 250 starter reward points so converting points to a voucher can be tested
// without completing pickups first. Safe to run more than once: the points are added only once.
// Local / test databases only. Run `npm run seed:demo` first.
// Usage: npm run seed:rewards-demo
import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import { RewardTransaction } from '../models/RewardTransaction.js'
import { User } from '../models/User.js'

const STARTER_POINTS = 250
const NOTE = 'Demo starter points'

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to create demo reward data in production')
  process.exit(1)
}
if (!process.env.MONGODB_URI) {
  console.error('Set MONGODB_URI in server/.env first')
  process.exit(1)
}

await connectDB(process.env.MONGODB_URI)
try {
  const customer = await User.findOne({ email: 'plus@savebite.test' })
  if (!customer) throw new Error('Run npm run seed:demo first to create plus@savebite.test')
  if (customer.plan !== 'plus') throw new Error('plus@savebite.test is not on the Plus plan; run npm run seed:demo again')

  const already = await RewardTransaction.exists({ customer: customer._id, type: 'adjustment', note: NOTE })
  if (already) {
    console.log('Starter points were already added')
  } else {
    await RewardTransaction.create({ customer: customer._id, type: 'adjustment', points: STARTER_POINTS, note: NOTE })
    await User.updateOne({ _id: customer._id }, { $inc: { rewardPoints: STARTER_POINTS } })
    console.log(`Added ${STARTER_POINTS} starter points to plus@savebite.test`)
  }
} finally {
  await mongoose.disconnect()
}
