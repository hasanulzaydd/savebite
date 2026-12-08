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
import { hasConfiguredOpeningSchedule } from '../utils/openingSchedule.js'
import { calculateSalePrice, expiryEnd, scheduledPickupSlotStarts } from '../utils/listingRules.js'

const PICKUP_SLOT_MS = 30 * 60 * 1000
const pexelsPhoto = (id) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`

const sampleItems = [
  {
    itemName: 'Analytics Cinnamon Roll Box',
    photoUrl: pexelsPhoto(30403209),
    quantity: 8,
    originalPrice: 360,
    discountPercent: 35,
    pickupCode: '990008',
    pickupHour: 16,
  },
  {
    itemName: 'Analytics Cheese Scone Box',
    photoUrl: pexelsPhoto(40321541),
    quantity: 8,
    originalPrice: 300,
    discountPercent: 30,
    pickupCode: '990009',
    pickupHour: 18,
  },
  {
    itemName: 'Analytics Banana Bread Loaf',
    photoUrl: pexelsPhoto(40321541),
    quantity: 8,
    originalPrice: 320,
    discountPercent: 25,
  },
]

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to create demo review data in production')
  process.exit(1)
}
if (!process.env.MONGODB_URI) {
  console.error('Set MONGODB_URI in server/.env first')
  process.exit(1)
}

await connectDB(process.env.MONGODB_URI)
try {
  const [partnerUser, customer] = await Promise.all([
    User.findOne({ email: 'analytics@savebite.test' }),
    User.findOne({ email: 'customer@savebite.test' }),
  ])
  if (!partnerUser || !customer) {
    throw new Error('Seed demo accounts with npm run seed:demo before adding review test data')
  }

  const partner = await Partner.findOne({ user: partnerUser._id })
  if (!partner || partner.approvalStatus !== 'approved') {
    throw new Error('Analytics Demo Bakery must be approved before adding review test data')
  }
  if (!hasConfiguredOpeningSchedule(partner.openingSchedule)) {
    throw new Error('Configure Analytics Demo Bakery opening hours before adding review test data')
  }

  const settings = await getSettings()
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

  const yesterday = dhakaDate(-1)
  const tomorrow = dhakaDate(1)
  const pickupStart = new Date(`${yesterday}T${partner.openingSchedule.openTime}:00+06:00`)
  const pickupEnd = expiryEnd(tomorrow)
  if (!pickupEnd || pickupEnd <= pickupStart) {
    throw new Error('Could not create a valid Analytics Demo Bakery pickup window')
  }

  const listingsByName = new Map()
  for (const sample of sampleItems) {
    let listing = await Listing.findOne({ partner: partner._id, itemName: sample.itemName })
    if (!listing) {
      const discountPercent = Math.max(settings.minDiscountPercent, sample.discountPercent)
      listing = new Listing({
        partner: partner._id,
        itemName: sample.itemName,
        category: 'bakery',
        dietType: 'veg',
        photoUrl: sample.photoUrl,
        quantity: sample.quantity,
        originalPrice: sample.originalPrice,
        discountPercent,
        salePrice: calculateSalePrice(sample.originalPrice, discountPercent),
        expiryDate: pickupEnd,
        pickupStart,
        pickupEnd,
        pickupSlotMinutes: 30,
        maxCustomersPerSlot: 4,
        status: 'active',
      })
      await listing.save()
    }

    const now = Date.now()
    const startsAt = scheduledPickupSlotStarts(
      listing.pickupStart,
      listing.pickupEnd,
      partner.openingSchedule,
    ).filter((time) => time.getTime() + PICKUP_SLOT_MS > now)
    if (startsAt.length) {
      await PickupSlot.bulkWrite(startsAt.map((time) => ({
        updateOne: {
          filter: { listing: listing._id, startsAt: time },
          update: {
            $setOnInsert: {
              listing: listing._id,
              startsAt: time,
              capacity: listing.maxCustomersPerSlot,
            },
          },
          upsert: true,
        },
      })))
      await ensurePartnerPickupSlots(partner._id, startsAt, listing.maxCustomersPerSlot)
    }
    listingsByName.set(sample.itemName, listing)
  }

  let newPickupOrders = 0
  for (const sample of sampleItems.filter((item) => item.pickupCode)) {
    const listing = listingsByName.get(sample.itemName)
    const pickupAt = new Date(`${yesterday}T${String(sample.pickupHour).padStart(2, '0')}:00:00+06:00`)
    const existing = await Order.findOne({ partner: partner._id, pickupCode: sample.pickupCode })
    if (existing) {
      if (String(existing.customer) !== String(customer._id)) {
        throw new Error(`Pickup code ${sample.pickupCode} is already used by another customer`)
      }
      continue
    }
    if (listing.quantity < 1) {
      throw new Error(`No remaining inventory for ${sample.itemName}`)
    }

    await new Order({
      customer: customer._id,
      partner: partner._id,
      listing: listing._id,
      items: [{
        listing: listing._id,
        quantity: 1,
        unitPrice: listing.salePrice,
        originalUnitPrice: listing.originalPrice,
      }],
      quantity: 1,
      unitPrice: listing.salePrice,
      totalPrice: listing.salePrice,
      totalSavings: Math.round((listing.originalPrice - listing.salePrice) * 100) / 100,
      pickupAt,
      pickupCode: sample.pickupCode,
      status: 'completed',
      completedAt: new Date(pickupAt.getTime() + PICKUP_SLOT_MS),
    }).save()

    listing.quantity -= 1
    listing.firstReservedAt = listing.firstReservedAt || pickupAt
    await listing.save()
    newPickupOrders += 1
  }

  console.log(`Ready: ${sampleItems.length} Analytics Demo Bakery food listings`)
  console.log(`Added ${newPickupOrders} picked-up, unrated orders for Demo Customer`)
} finally {
  await mongoose.disconnect()
}
