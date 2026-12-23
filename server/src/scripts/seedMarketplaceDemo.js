import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import { Listing } from '../models/Listing.js'
import { Order } from '../models/Order.js'
import { Partner } from '../models/Partner.js'
import { PickupSlot } from '../models/PickupSlot.js'
import { User } from '../models/User.js'
import { getSettings } from '../models/Settings.js'
import { ensurePartnerPickupSlots } from '../services/pickupSlots.js'
import { calculateSalePrice, expiryEnd, scheduledPickupSlotStarts } from '../utils/listingRules.js'

const dailyHours = { openTime: '08:00', closeTime: '21:00', closedDays: [] }
const pickupSlotMs = 30 * 60 * 1000
const pexelsPhoto = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`

const demoPartners = [
  {
    email: 'harvest@savebite.test',
    name: 'Harvest Table Partner',
    phone: '01700000012',
    businessName: 'Harvest Table Restaurant',
    businessType: 'restaurant',
    area: 'Dhanmondi',
    location: { lat: 23.7440, lng: 90.3790 },
    photoUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80',
    tradeLicenseNumber: 'DEMO-0008',
    bagFee: 10,
    foodBoxFee: 20,
    items: [
      { itemName: 'Chicken Biryani Box', category: 'meals', dietType: 'non-veg', photoUrl: pexelsPhoto(34683317), quantity: 12, originalPrice: 420, discountPercent: 35 },
      { itemName: 'Vegetable Curry Rice Bowl', category: 'meals', dietType: 'veg', photoUrl: pexelsPhoto(8923092), quantity: 10, originalPrice: 320, discountPercent: 30 },
      { itemName: 'Chicken Sandwich Combo', category: 'snacks', dietType: 'non-veg', photoUrl: pexelsPhoto(1639557), quantity: 10, originalPrice: 280, discountPercent: 25 },
      { itemName: 'Lentil Soup Cup', category: 'meals', dietType: 'veg', photoUrl: pexelsPhoto(539451), quantity: 8, originalPrice: 200, discountPercent: 25 },
      { itemName: 'Spinach Feta Pastry', category: 'bakery', dietType: 'veg', photoUrl: pexelsPhoto(1519700), quantity: 8, originalPrice: 240, discountPercent: 25 },
      { itemName: 'Grilled Chicken Wrap', category: 'meals', dietType: 'non-veg', photoUrl: pexelsPhoto(1639557), quantity: 7, originalPrice: 300, discountPercent: 30 },
      { itemName: 'Chocolate Muffin Pair', category: 'bakery', dietType: 'veg', photoUrl: pexelsPhoto(6210959), quantity: 9, originalPrice: 180, discountPercent: 25 },
    ],
  },
  {
    email: 'noodlebowl@savebite.test',
    name: 'Noodle Bowl Partner',
    phone: '01700000013',
    businessName: 'Noodle Bowl Kitchen',
    businessType: 'restaurant',
    area: 'Banani',
    location: { lat: 23.7980, lng: 90.4010 },
    photoUrl: 'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=800&q=80',
    tradeLicenseNumber: 'DEMO-0009',
    bagFee: 12,
    foodBoxFee: 22,
    items: [
      { itemName: 'Beef Noodle Bowl', category: 'meals', dietType: 'non-veg', photoUrl: pexelsPhoto(1279330), quantity: 10, originalPrice: 480, discountPercent: 35 },
      { itemName: 'Vegetable Udon Bowl', category: 'meals', dietType: 'veg', photoUrl: pexelsPhoto(1279330), quantity: 10, originalPrice: 400, discountPercent: 30 },
      { itemName: 'Dumpling Pack', category: 'snacks', dietType: 'non-veg', photoUrl: pexelsPhoto(5409010), quantity: 12, originalPrice: 260, discountPercent: 25 },
      { itemName: 'Chicken Spring Rolls', category: 'snacks', dietType: 'non-veg', photoUrl: pexelsPhoto(5848496), quantity: 10, originalPrice: 320, discountPercent: 30 },
      { itemName: 'Tofu Teriyaki Bowl', category: 'meals', dietType: 'veg', photoUrl: pexelsPhoto(1279330), quantity: 8, originalPrice: 360, discountPercent: 30 },
      { itemName: 'Sesame Noodles Box', category: 'meals', dietType: 'veg', photoUrl: pexelsPhoto(1279330), quantity: 9, originalPrice: 280, discountPercent: 25 },
      { itemName: 'Prawn Dumpling Pack', category: 'snacks', dietType: 'non-veg', photoUrl: pexelsPhoto(5409010), quantity: 7, originalPrice: 340, discountPercent: 30 },
    ],
  },
  {
    email: 'dailybasket@savebite.test',
    name: 'Daily Basket Partner',
    phone: '01700000014',
    businessName: 'Daily Basket Supershop',
    businessType: 'supershop',
    area: 'Uttara',
    location: { lat: 23.8720, lng: 90.3860 },
    photoUrl: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80',
    tradeLicenseNumber: 'DEMO-0010',
    bagFee: 8,
    foodBoxFee: 18,
    items: [
      { itemName: 'Plain Yogurt Tub', category: 'dairy', dietType: 'veg', photoUrl: pexelsPhoto(7033652), quantity: 14, originalPrice: 180, discountPercent: 25 },
      { itemName: 'Ripe Mango Bundle', category: 'groceries', dietType: 'veg', photoUrl: pexelsPhoto(918643), quantity: 12, originalPrice: 300, discountPercent: 30 },
      { itemName: 'Farm Eggs (6 pack)', category: 'groceries', dietType: 'non-veg', photoUrl: pexelsPhoto(4110225), quantity: 16, originalPrice: 190, discountPercent: 25 },
      { itemName: 'Whole Wheat Flour (1 kg)', category: 'groceries', dietType: 'veg', photoUrl: pexelsPhoto(7236112), quantity: 12, originalPrice: 150, discountPercent: 20 },
      { itemName: 'Cheddar Cheese Block', category: 'dairy', dietType: 'veg', photoUrl: pexelsPhoto(7033652), quantity: 8, originalPrice: 260, discountPercent: 25 },
      { itemName: 'Strawberry Yogurt Cups', category: 'dairy', dietType: 'veg', photoUrl: pexelsPhoto(7033652), quantity: 10, originalPrice: 210, discountPercent: 25 },
      { itemName: 'Mixed Nuts Snack Pack', category: 'snacks', dietType: 'veg', photoUrl: pexelsPhoto(7236112), quantity: 12, originalPrice: 190, discountPercent: 20 },
    ],
  },
  {
    email: 'freshcorner@savebite.test',
    name: 'Fresh Corner Partner',
    phone: '01700000015',
    businessName: 'Fresh Corner Supershop',
    businessType: 'supershop',
    area: 'Mirpur',
    location: { lat: 23.8170, lng: 90.3710 },
    photoUrl: 'https://images.unsplash.com/photo-1579113800032-c38bd7635818?auto=format&fit=crop&w=800&q=80',
    tradeLicenseNumber: 'DEMO-0011',
    bagFee: 8,
    foodBoxFee: 18,
    items: [
      { itemName: 'Fresh Milk Bottle', category: 'dairy', dietType: 'veg', photoUrl: pexelsPhoto(1550583724), quantity: 12, originalPrice: 140, discountPercent: 25 },
      { itemName: 'Orange Juice Bottle', category: 'beverages', dietType: 'veg', photoUrl: pexelsPhoto(1493080), quantity: 12, originalPrice: 220, discountPercent: 30 },
      { itemName: 'Rolled Oats Pack', category: 'groceries', dietType: 'veg', photoUrl: pexelsPhoto(6210959), quantity: 12, originalPrice: 260, discountPercent: 25 },
      { itemName: 'Seasonal Vegetable Box', category: 'groceries', dietType: 'veg', photoUrl: pexelsPhoto(1546163), quantity: 10, originalPrice: 350, discountPercent: 30 },
      { itemName: 'Cold Brew Coffee Bottle', category: 'beverages', dietType: 'veg', photoUrl: pexelsPhoto(1493080), quantity: 10, originalPrice: 240, discountPercent: 25 },
      { itemName: 'Banana Oat Loaf', category: 'bakery', dietType: 'veg', photoUrl: pexelsPhoto(6210959), quantity: 7, originalPrice: 280, discountPercent: 25 },
      { itemName: 'Red Lentil Pack (1 kg)', category: 'groceries', dietType: 'veg', photoUrl: pexelsPhoto(1546163), quantity: 12, originalPrice: 170, discountPercent: 20 },
    ],
  },
]

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to create demo marketplace data in production')
  process.exit(1)
}
if (!process.env.MONGODB_URI) {
  console.error('Set MONGODB_URI in server/.env first')
  process.exit(1)
}

await connectDB(process.env.MONGODB_URI)
try {
  const [existingDemoPartner, customer, admin, settings] = await Promise.all([
    User.findOne({ email: 'partner@savebite.test' }).select('+passwordHash'),
    User.findOne({ email: 'customer@savebite.test' }),
    User.findOne({ email: 'admin@savebite.test' }),
    getSettings(),
  ])
  if (!existingDemoPartner?.passwordHash || !customer) {
    throw new Error('Run npm run seed:demo before adding marketplace fixtures')
  }

  const dateParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const dateValues = Object.fromEntries(dateParts.map(({ type, value }) => [type, value]))
  const dhakaDate = (offsetDays) => new Date(Date.UTC(
    Number(dateValues.year),
    Number(dateValues.month) - 1,
    Number(dateValues.day) + offsetDays,
  )).toISOString().slice(0, 10)

  const pickupDate = dhakaDate(1)
  const expiryDateText = dhakaDate(5)
  const pickupStart = new Date(`${pickupDate}T${dailyHours.openTime}:00+06:00`)
  const pickupEnd = expiryEnd(expiryDateText)
  const yesterday = dhakaDate(-1)
  const partnerAndListings = []

  for (const sample of demoPartners) {
    let user = await User.findOne({ email: sample.email }).select('+passwordHash')
    if (!user) {
      user = new User({
        name: sample.name,
        email: sample.email,
        phone: sample.phone,
        role: 'partner',
        status: 'active',
        plan: 'free',
        passwordHash: existingDemoPartner.passwordHash,
      })
    } else if (user.role !== 'partner') {
      throw new Error(`${sample.email} already exists with a different role`)
    }
    await user.save()

    let partner = await Partner.findOne({ user: user._id })
    if (!partner) {
      partner = new Partner({
        user: user._id,
        businessName: sample.businessName,
        businessType: sample.businessType,
        photoUrl: sample.photoUrl,
        address: `House 1, Road 1, ${sample.area}, Dhaka`,
        area: sample.area,
        location: sample.location,
        openingHours: '08:00–21:00 daily',
        openingSchedule: dailyHours,
        pickupInstructions: 'Show your SaveBite pickup code at the counter.',
        bagFee: sample.bagFee,
        foodBoxFee: sample.foodBoxFee,
        tradeLicenseNumber: sample.tradeLicenseNumber,
        approvalStatus: 'approved',
        reviewedBy: admin?._id,
        reviewedAt: new Date(),
      })
      await partner.save()
    } else if (partner.approvalStatus !== 'approved') {
      throw new Error(`${sample.businessName} must be approved before marketplace fixtures can be seeded`)
    } else {
      let updated = false
      if (!partner.address?.trim()) {
        partner.address = `House 1, Road 1, ${sample.area}, Dhaka`
        updated = true
      }
      if (!Number.isFinite(partner.location?.lat) || !Number.isFinite(partner.location?.lng)) {
        partner.location = sample.location
        updated = true
      }
      if (updated) await partner.save()
    }

    const listings = []
    for (const item of sample.items) {
      let listing = await Listing.findOne({ partner: partner._id, itemName: item.itemName })
      if (listing?.firstReservedAt) {
        listings.push(listing)
        continue
      }

      const discountPercent = Math.max(settings.minDiscountPercent, item.discountPercent)
      listing ||= new Listing({ partner: partner._id })
      Object.assign(listing, {
        partner: partner._id,
        itemName: item.itemName,
        category: item.category,
        dietType: item.dietType,
        photoUrl: item.photoUrl,
        quantity: item.quantity,
        originalPrice: item.originalPrice,
        discountPercent,
        salePrice: calculateSalePrice(item.originalPrice, discountPercent),
        expiryDate: pickupEnd,
        pickupStart,
        pickupEnd,
        pickupSlotMinutes: 30,
        maxCustomersPerSlot: 5,
        status: 'active',
        closedAt: undefined,
      })
      await listing.save()
      // Mongoose keeps createdAt immutable, so explicitly age demo fixtures past
      // the early-access window for free customers after seeding.
      await Listing.collection.updateOne(
        { _id: listing._id },
        { $set: { createdAt: new Date(Date.now() - 16 * 60 * 1000) } },
      )

      const startsAt = scheduledPickupSlotStarts(listing.pickupStart, listing.pickupEnd, partner.openingSchedule)
      await PickupSlot.deleteMany({ listing: listing._id })
      if (startsAt.length) {
        await PickupSlot.insertMany(startsAt.map((time) => ({
          listing: listing._id,
          startsAt: time,
          capacity: listing.maxCustomersPerSlot,
        })))
        await ensurePartnerPickupSlots(partner._id, startsAt, listing.maxCustomersPerSlot)
      }
      listings.push(listing)
    }
    partnerAndListings.push({ partner, listings })
  }

  let newUnratedOrders = 0
  for (const [index, fixture] of partnerAndListings.entries()) {
    const listing = fixture.listings[0]
    const pickupCode = `99100${index + 1}`
    const existing = await Order.findOne({ partner: fixture.partner._id, pickupCode })
    if (existing) {
      if (String(existing.customer) !== String(customer._id)) {
        throw new Error(`Pickup code ${pickupCode} is already used by another customer`)
      }
      continue
    }
    if (listing.quantity < 1) throw new Error(`No remaining inventory for ${listing.itemName}`)

    const pickupAt = new Date(`${yesterday}T${String(11 + index).padStart(2, '0')}:00:00+06:00`)
    await new Order({
      customer: customer._id,
      partner: fixture.partner._id,
      listing: listing._id,
      items: [{
        listing: listing._id,
        quantity: 1,
        unitPrice: listing.salePrice,
        originalUnitPrice: listing.originalPrice,
        packagingType: 'none',
        packagingFee: 0,
      }],
      quantity: 1,
      unitPrice: listing.salePrice,
      totalPrice: listing.salePrice,
      subtotalPrice: listing.salePrice,
      serviceFee: 0,
      packagingFee: 0,
      totalSavings: Math.round((listing.originalPrice - listing.salePrice) * 100) / 100,
      pickupAt,
      pickupCode,
      status: 'completed',
      completedAt: new Date(pickupAt.getTime() + pickupSlotMs),
    }).save()

    listing.quantity -= 1
    listing.firstReservedAt = listing.firstReservedAt || pickupAt
    await listing.save()
    newUnratedOrders += 1
  }

  console.log(`Seeded ${demoPartners.length} additional approved partners and ${demoPartners.reduce((count, partner) => count + partner.items.length, 0)} food items.`)
  console.log(`Added ${newUnratedOrders} completed, unrated orders for customer@savebite.test.`)
  console.log('New partner accounts reuse the password for partner@savebite.test; existing passwords and reviews are preserved.')
  console.log(`New listings expire on ${expiryDateText} Dhaka time (five days from today).`)
} finally {
  await mongoose.disconnect()
}
