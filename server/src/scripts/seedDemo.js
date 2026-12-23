// Creates simple demo accounts for every type of user, or resets them to this state if they exist.
// Local / test databases only. DEMO_PASSWORD resets all demo accounts when supplied. If it is
// omitted, new demo accounts reuse the existing demo partner's password hash without exposing it.
// Usage: npm run seed:demo
import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import { Listing } from '../models/Listing.js'
import { Order } from '../models/Order.js'
import { User } from '../models/User.js'
import { Partner } from '../models/Partner.js'
import { PickupSlot } from '../models/PickupSlot.js'
import { getSettings } from '../models/Settings.js'
import { ensurePartnerPickupSlots } from '../services/pickupSlots.js'
import { calculateSalePrice, expiryEnd, scheduledPickupSlotStarts } from '../utils/listingRules.js'

const dailyHours = (openTime, closeTime) => ({ openTime, closeTime, closedDays: [] })

const PASSWORD = process.env.DEMO_PASSWORD

const DEMO_PARTNER_LOCATIONS = {
  'partner@savebite.test': { lat: 23.7465, lng: 90.3760 },
  'supershop@savebite.test': { lat: 23.7925, lng: 90.4078 },
  'restaurant@savebite.test': { lat: 23.7937, lng: 90.4066 },
  'catering@savebite.test': { lat: 23.8759, lng: 90.3795 },
  'analytics@savebite.test': { lat: 23.7480, lng: 90.3800 },
  'pending@savebite.test': { lat: 23.7950, lng: 90.4130 },
  'rejected@savebite.test': { lat: 23.8223, lng: 90.3654 },
}

const ACCOUNTS = [
  { email: 'admin@savebite.test', name: 'Demo Admin', phone: '01700000001', role: 'admin' },
  { email: 'customer@savebite.test', name: 'Demo Customer', phone: '01700000002', role: 'customer' },
  {
    email: 'plus@savebite.test',
    name: 'Demo Plus Customer',
    phone: '01700000011',
    role: 'customer',
    plan: 'plus',
    rewardPoints: 160,
  },
  { email: 'blocked@savebite.test', name: 'Blocked Customer', phone: '01700000003', role: 'customer', status: 'blocked' },
  {
    email: 'partner@savebite.test', name: 'Demo Partner', phone: '01700000004', role: 'partner',
    business: {
      businessName: 'Demo Bakery',
      businessType: 'bakery',
      photoUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80',
      area: 'Dhanmondi',
      openingHours: '09:00–20:00 daily',
      openingSchedule: dailyHours('09:00', '20:00'),
      tradeLicenseNumber: 'DEMO-0001',
      approvalStatus: 'approved',
    },
  },
  {
    email: 'supershop@savebite.test', name: 'Demo Supershop Partner', phone: '01700000007', role: 'partner',
    business: {
      businessName: 'Green Basket Supershop',
      businessType: 'supershop',
      photoUrl: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80',
      area: 'Gulshan',
      openingHours: '08:00–22:00 daily',
      openingSchedule: dailyHours('08:00', '22:00'),
      tradeLicenseNumber: 'DEMO-0004',
      approvalStatus: 'approved',
    },
  },
  {
    email: 'restaurant@savebite.test', name: 'Demo Restaurant Partner', phone: '01700000008', role: 'partner',
    business: {
      businessName: 'City Table Restaurant',
      businessType: 'restaurant',
      photoUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80',
      area: 'Banani',
      openingHours: '11:00–23:00 daily',
      openingSchedule: dailyHours('11:00', '23:00'),
      tradeLicenseNumber: 'DEMO-0005',
      approvalStatus: 'approved',
    },
  },
  {
    email: 'catering@savebite.test', name: 'Demo Catering Partner', phone: '01700000009', role: 'partner',
    business: {
      businessName: 'Gather & Serve Catering',
      businessType: 'catering',
      photoUrl: 'https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=800&q=80',
      area: 'Uttara',
      openingHours: '09:00–20:00 daily',
      openingSchedule: dailyHours('09:00', '20:00'),
      tradeLicenseNumber: 'DEMO-0006',
      approvalStatus: 'approved',
    },
  },
  {
    email: 'analytics@savebite.test', name: 'Analytics Demo Partner', phone: '01700000010', role: 'partner',
    business: {
      businessName: 'Analytics Demo Bakery',
      businessType: 'bakery',
      photoUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80',
      area: 'Dhanmondi',
      openingHours: '10:00–23:00 daily',
      openingSchedule: dailyHours('10:00', '23:00'),
      tradeLicenseNumber: 'DEMO-0007',
      approvalStatus: 'approved',
    },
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

const pexelsPhoto = (id, extension = 'jpeg') =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.${extension}?auto=compress&cs=tinysrgb&w=800`

const SAMPLE_LISTINGS = [
  { email: 'partner@savebite.test', itemName: 'Sourdough Bread Loaf', category: 'bakery', dietType: 'veg', photoUrl: pexelsPhoto(40321541), quantity: 8, originalPrice: 220, discountPercent: 35 },
  { email: 'partner@savebite.test', itemName: 'Croissant Box', category: 'bakery', dietType: 'veg', photoUrl: pexelsPhoto(30403209), quantity: 6, originalPrice: 300, discountPercent: 30 },
  { email: 'supershop@savebite.test', itemName: 'Egg Tray (6 eggs)', category: 'groceries', dietType: 'non-veg', photoUrl: pexelsPhoto(4110225), quantity: 12, originalPrice: 180, discountPercent: 25 },
  { email: 'supershop@savebite.test', itemName: 'Wheat Flour (1 kg)', category: 'groceries', dietType: 'veg', photoUrl: pexelsPhoto(7236112), quantity: 10, originalPrice: 140, discountPercent: 30 },
  { email: 'supershop@savebite.test', itemName: 'Black Tea Pack', category: 'beverages', dietType: 'veg', photoUrl: pexelsPhoto(1493080), quantity: 8, originalPrice: 220, discountPercent: 25 },
  { email: 'supershop@savebite.test', itemName: 'Milk Carton', category: 'dairy', dietType: 'veg', photoUrl: pexelsPhoto(12420819, 'png'), quantity: 12, originalPrice: 110, discountPercent: 20 },
  { email: 'restaurant@savebite.test', itemName: 'Chicken Fried Rice', category: 'meals', dietType: 'non-veg', photoUrl: pexelsPhoto(34683317), quantity: 10, originalPrice: 380, discountPercent: 35 },
  { email: 'restaurant@savebite.test', itemName: 'Fried Chicken Meal', category: 'meals', dietType: 'non-veg', photoUrl: pexelsPhoto(9872916), quantity: 8, originalPrice: 420, discountPercent: 30 },
  { email: 'restaurant@savebite.test', itemName: 'Pizza Slice Box', category: 'meals', dietType: 'veg', photoUrl: pexelsPhoto(6068717), quantity: 6, originalPrice: 350, discountPercent: 30 },
  { email: 'restaurant@savebite.test', itemName: 'Samosa Pack', category: 'snacks', dietType: 'veg', photoUrl: pexelsPhoto(37153389), quantity: 12, originalPrice: 180, discountPercent: 25 },
  { email: 'catering@savebite.test', itemName: 'Engg Fried Rice Set', category: 'meals', dietType: 'non-veg', photoUrl: pexelsPhoto(34683317), quantity: 6, originalPrice: 650, discountPercent: 35 },
  { email: 'catering@savebite.test', itemName: 'Plain Rice Set', category: 'meals', dietType: 'veg', photoUrl: pexelsPhoto(8923092), quantity: 8, originalPrice: 500, discountPercent: 30 },
  { email: 'catering@savebite.test', itemName: 'Chicken Rice Set', category: 'meals', dietType: 'non-veg', photoUrl: pexelsPhoto(28635476), quantity: 5, originalPrice: 750, discountPercent: 35 },
  { email: 'analytics@savebite.test', itemName: 'Analytics Bread Basket', category: 'bakery', dietType: 'veg', photoUrl: pexelsPhoto(40321541), quantity: 10, originalPrice: 320, discountPercent: 30 },
  { email: 'analytics@savebite.test', itemName: 'Analytics Pastry Box', category: 'bakery', dietType: 'veg', photoUrl: pexelsPhoto(30403209), quantity: 8, originalPrice: 400, discountPercent: 35 },
  { email: 'partner@savebite.test', itemName: 'Blueberry Muffin Pack', category: 'bakery', dietType: 'veg', photoUrl: pexelsPhoto(6210959), quantity: 10, originalPrice: 240, discountPercent: 25 },
  { email: 'partner@savebite.test', itemName: 'Cheese Bread Rolls', category: 'bakery', dietType: 'veg', photoUrl: pexelsPhoto(40321541), quantity: 8, originalPrice: 200, discountPercent: 20 },
  { email: 'restaurant@savebite.test', itemName: 'Vegetable Noodle Bowl', category: 'meals', dietType: 'veg', photoUrl: pexelsPhoto(1279330), quantity: 9, originalPrice: 320, discountPercent: 25 },
  { email: 'restaurant@savebite.test', itemName: 'Chicken Shawarma Wrap', category: 'meals', dietType: 'non-veg', photoUrl: pexelsPhoto(1639557), quantity: 8, originalPrice: 350, discountPercent: 30 },
  { email: 'restaurant@savebite.test', itemName: 'Vegetable Samosa Pack', category: 'snacks', dietType: 'veg', photoUrl: pexelsPhoto(37153389), quantity: 12, originalPrice: 160, discountPercent: 25 },
  { email: 'supershop@savebite.test', itemName: 'Orange Juice Bottle', category: 'beverages', dietType: 'veg', photoUrl: pexelsPhoto(1493080), quantity: 10, originalPrice: 200, discountPercent: 20 },
  { email: 'supershop@savebite.test', itemName: 'Plain Yogurt Cups', category: 'dairy', dietType: 'veg', photoUrl: pexelsPhoto(7033652), quantity: 10, originalPrice: 180, discountPercent: 25 },
  { email: 'supershop@savebite.test', itemName: 'Cheddar Cheese Pack', category: 'dairy', dietType: 'veg', photoUrl: pexelsPhoto(7033652), quantity: 8, originalPrice: 260, discountPercent: 20 },
  { email: 'supershop@savebite.test', itemName: 'Red Lentils (1 kg)', category: 'groceries', dietType: 'veg', photoUrl: pexelsPhoto(7236112), quantity: 12, originalPrice: 170, discountPercent: 20 },
  { email: 'supershop@savebite.test', itemName: 'Fresh Mango Bundle', category: 'groceries', dietType: 'veg', photoUrl: pexelsPhoto(918643), quantity: 10, originalPrice: 280, discountPercent: 25 },
  { email: 'supershop@savebite.test', itemName: 'Roasted Nut Snack Pack', category: 'other', dietType: 'veg', photoUrl: pexelsPhoto(7236112), quantity: 10, originalPrice: 220, discountPercent: 20 },
  { email: 'catering@savebite.test', itemName: 'Mini Dessert Box', category: 'snacks', dietType: 'veg', photoUrl: pexelsPhoto(30403209), quantity: 8, originalPrice: 300, discountPercent: 25 },
]

const STALE_SAMPLE_LISTINGS = [
  { email: 'partner@savebite.test', itemNames: ['Bakery Pastry Box'] },
  { email: 'supershop@savebite.test', itemNames: ['Seasonal Produce Box', 'Fresh Greens Bundle'] },
  { email: 'restaurant@savebite.test', itemNames: ['Chicken Rice Meal', 'Vegetable Curry Meal'] },
  { email: 'catering@savebite.test', itemNames: ['Catering Lunch Box', 'Meeting Snack Platter'] },
]

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to create demo accounts with public passwords in production')
  process.exit(1)
}
if (!process.env.MONGODB_URI) {
  console.error('Set MONGODB_URI in server/.env first')
  process.exit(1)
}
if (PASSWORD && PASSWORD.length < 8) {
  console.error('DEMO_PASSWORD must be at least 8 characters')
  process.exit(1)
}

await connectDB(process.env.MONGODB_URI)
const existingDemoPartner = PASSWORD
  ? null
  : await User.findOne({ email: 'partner@savebite.test' }).select('+passwordHash')
if (!PASSWORD && !existingDemoPartner?.passwordHash) {
  console.error('Set DEMO_PASSWORD or seed the existing demo partner account first')
  await mongoose.disconnect()
  process.exit(1)
}

let admin
const partnersByEmail = new Map()
const usersByEmail = new Map()
for (const a of ACCOUNTS) {
  const user = (await User.findOne({ email: a.email })) || new User({ email: a.email })
  const now = new Date()

  user.set({
    name: a.name,
    phone: a.phone,
    role: a.role,
    status: a.status || 'active',
    plan: a.plan || 'free',
    subscription: a.plan === 'plus'
      ? {
          billingCycle: 'monthly',
          startedAt: now,
          expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        }
      : {
          billingCycle: null,
          startedAt: null,
          expiresAt: null,
        },
    rewardPoints: a.rewardPoints ?? 0,
  })
  if (PASSWORD) await user.setPassword(PASSWORD)
  else if (user.isNew) user.passwordHash = existingDemoPartner.passwordHash
  await user.save()
  usersByEmail.set(a.email, user)
  if (a.role === 'admin') admin = user

  if (a.business) {
    const decided = a.business.approvalStatus !== 'pending'
    const existingPartner = await Partner.findOne({ user: user._id }).select('location')
    const location = Number.isFinite(existingPartner?.location?.lat) && Number.isFinite(existingPartner?.location?.lng)
      ? existingPartner.location
      : DEMO_PARTNER_LOCATIONS[a.email]
    if (!location) throw new Error(`Missing demo map point for ${a.email}`)
    const partner = await Partner.findOneAndUpdate(
      { user: user._id },
      {
        user: user._id,
        address: `House 1, Road 1, ${a.business.area}, Dhaka`,
        location,
        rejectionReason: '',
        submittedAt: new Date(),
        reviewedBy: decided ? admin._id : null,
        reviewedAt: decided ? new Date() : null,
        ...a.business,
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    )
    partnersByEmail.set(a.email, partner)
  }
  console.log(`${a.email.padEnd(24)} ${a.role}${a.status ? ` (${a.status})` : ''}${a.business ? ` (${a.business.approvalStatus})` : ''}`)
}

const settings = await getSettings()
const dateParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).formatToParts(new Date())
const dateValues = Object.fromEntries(dateParts.map(({ type, value }) => [type, value]))
const pickupDate = new Date(Date.UTC(Number(dateValues.year), Number(dateValues.month) - 1, Number(dateValues.day) + 5))
const pickupDateText = pickupDate.toISOString().slice(0, 10)
const pickupStart = new Date()
const pickupEnd = expiryEnd(pickupDateText)
const expiryDate = pickupEnd

const bakery = partnersByEmail.get('partner@savebite.test')
const existingBakeryPreview = await Listing.findOne({ partner: bakery._id, itemName: 'Demo Bakery Preview Meal' })
if (existingBakeryPreview) {
  existingBakeryPreview.photoUrl = pexelsPhoto(40321541)
  existingBakeryPreview.expiryDate = expiryDate
  await existingBakeryPreview.save()
}

for (const stale of STALE_SAMPLE_LISTINGS) {
  const partner = partnersByEmail.get(stale.email)
  for (const itemName of stale.itemNames) {
    const listing = await Listing.findOne({ partner: partner._id, itemName })
    if (!listing || listing.firstReservedAt) continue
    await PickupSlot.deleteMany({ listing: listing._id })
    await Listing.deleteOne({ _id: listing._id })
  }
}

for (const sample of SAMPLE_LISTINGS) {
  const partner = partnersByEmail.get(sample.email)
  if (!partner) throw new Error(`Missing demo partner for ${sample.email}`)
  const existing = await Listing.findOne({ partner: partner._id, itemName: sample.itemName })
  if (existing?.firstReservedAt) {
    console.log(`Preserved reserved demo listing: ${sample.itemName}`)
    continue
  }

  const discountPercent = Math.max(settings.minDiscountPercent, sample.discountPercent)
  const listing = existing || new Listing({ partner: partner._id })
  const startsAt = scheduledPickupSlotStarts(
    pickupStart,
    pickupEnd,
    partner.openingSchedule,
  )
  Object.assign(listing, {
    partner: partner._id,
    itemName: sample.itemName,
    category: sample.category,
    dietType: sample.dietType,
    photoUrl: sample.photoUrl,
    // Demo food should be visible to free customers as soon as the seed completes.
    createdAt: new Date(Date.now() - 16 * 60 * 1000),
    quantity: sample.quantity,
    originalPrice: sample.originalPrice,
    discountPercent,
    salePrice: calculateSalePrice(sample.originalPrice, discountPercent),
    expiryDate,
    pickupStart,
    pickupEnd,
    pickupSlotMinutes: 30,
    maxCustomersPerSlot: 4,
    status: 'active',
    closedAt: undefined,
  })
  await listing.save()
  // Mongoose treats createdAt as immutable; use the collection API so seeded listings
  // bypass the 15-minute early-access window for free demo customers immediately.
  await Listing.collection.updateOne(
    { _id: listing._id },
    { $set: { createdAt: new Date(Date.now() - 16 * 60 * 1000) } },
  )

  await PickupSlot.deleteMany({ listing: listing._id })
  await PickupSlot.insertMany(startsAt.map((time) => ({
    listing: listing._id,
    startsAt: time,
    capacity: listing.maxCustomersPerSlot,
  })))
  await ensurePartnerPickupSlots(partner._id, startsAt, listing.maxCustomersPerSlot)
}

const analyticsCustomer = usersByEmail.get('customer@savebite.test')
const analyticsDate = new Date(Date.UTC(
  Number(dateValues.year),
  Number(dateValues.month) - 1,
  Math.max(1, Number(dateValues.day) - 1),
))
const analyticsDateText = analyticsDate.toISOString().slice(0, 10)
const analyticsOrders = [
  { partnerEmail: 'analytics@savebite.test', pickupHour: 10, listingName: 'Analytics Bread Basket', quantity: 2, rating: 5, review: 'Fresh bread and an easy pickup.' },
  { partnerEmail: 'analytics@savebite.test', pickupHour: 12, listingName: 'Analytics Pastry Box', quantity: 3, rating: 4, review: 'Good pastries and great value.' },
  { partnerEmail: 'analytics@savebite.test', pickupHour: 14, listingName: 'Analytics Bread Basket', quantity: 1, rating: 5, review: 'Friendly service and tasty bread.' },
  { partnerEmail: 'partner@savebite.test', pickupHour: 11, listingName: 'Sourdough Bread Loaf', quantity: 1, rating: 5, review: 'Fresh bread and a quick pickup.' },
  { partnerEmail: 'restaurant@savebite.test', pickupHour: 13, listingName: 'Chicken Fried Rice', quantity: 1, rating: 4, review: 'Tasty meal and good value.' },
  { partnerEmail: 'supershop@savebite.test', pickupHour: 15, listingName: 'Egg Tray (6 eggs)', quantity: 1, rating: 5, review: 'Good quality and clearly labelled.' },
]

for (const [index, sample] of analyticsOrders.entries()) {
  const partner = partnersByEmail.get(sample.partnerEmail)
  const listing = await Listing.findOne({ partner: partner._id, itemName: sample.listingName })
  if (!listing) throw new Error(`Missing analytics demo listing: ${sample.listingName}`)
  const pickupAt = new Date(`${analyticsDateText}T${String(sample.pickupHour).padStart(2, '0')}:00:00+06:00`)
  const completedAt = new Date(pickupAt.getTime() + 30 * 60 * 1000)
  await Order.findOneAndUpdate(
    { partner: partner._id, pickupCode: `99000${index + 1}` },
    {
      customer: analyticsCustomer._id,
      partner: partner._id,
      listing: listing._id,
      items: [{
        listing: listing._id,
        quantity: sample.quantity,
        unitPrice: listing.salePrice,
        originalUnitPrice: listing.originalPrice,
      }],
      quantity: sample.quantity,
      unitPrice: listing.salePrice,
      totalPrice: Math.round(listing.salePrice * sample.quantity * 100) / 100,
      totalSavings: Math.round((listing.originalPrice - listing.salePrice) * sample.quantity * 100) / 100,
      pickupAt,
      pickupCode: `99000${index + 1}`,
      status: 'completed',
      completedAt,
      rating: sample.rating,
      review: sample.review,
      reviewedAt: completedAt,
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  )
}

const bakeryListing = await Listing.findOne({ partner: bakery._id, itemName: 'Croissant Box' })
if (!bakeryListing) throw new Error('Missing demo review listing: Croissant Box')
const reviewPickupAt = new Date(`${analyticsDateText}T16:00:00+06:00`)
await Order.findOneAndUpdate(
  { partner: bakery._id, pickupCode: '990007' },
  {
    $setOnInsert: {
      customer: analyticsCustomer._id,
      partner: bakery._id,
      listing: bakeryListing._id,
      items: [{
        listing: bakeryListing._id,
        quantity: 1,
        unitPrice: bakeryListing.salePrice,
        originalUnitPrice: bakeryListing.originalPrice,
      }],
      quantity: 1,
      unitPrice: bakeryListing.salePrice,
      totalPrice: bakeryListing.salePrice,
      totalSavings: Math.round((bakeryListing.originalPrice - bakeryListing.salePrice) * 100) / 100,
      pickupAt: reviewPickupAt,
      pickupCode: '990007',
      status: 'completed',
      completedAt: new Date(reviewPickupAt.getTime() + 30 * 60 * 1000),
    },
  },
  { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
)

console.log(`\nSeeded ${SAMPLE_LISTINGS.length} sample food listings, ${analyticsOrders.length} completed demo reviews, and one eligible demo order`)
console.log(PASSWORD
  ? '\nAll demo accounts use DEMO_PASSWORD from server/.env'
  : '\nExisting demo accounts kept their password; new demo accounts reuse the existing demo partner login.')
await mongoose.disconnect()
