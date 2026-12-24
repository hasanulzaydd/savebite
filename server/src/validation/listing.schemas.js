
//Search and Filter BE (SK)

import { z } from 'zod'
import { hasPaisaPrecision } from '../utils/financialRules.js'
import { reportDateRange } from '../utils/listingRules.js'
import { ALLERGENS, DIET_TYPES, LISTING_CATEGORIES } from '../models/Listing.js'
import { PICKUP_TIME_RANGES } from '../utils/listingSearch.js'

const dateTime = z.string().datetime({ offset: true })
const calendarDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}, 'Enter a valid date')
const imageUrl = z.string().url().refine((value) => {
  try {
    const protocol = new URL(value).protocol
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}, 'Enter an HTTP or HTTPS image URL')
// Shared with the customer profile (M2.4); duplicates are dropped.
export const allergenList = z
  .array(z.enum(ALLERGENS, { message: 'Choose allergens from the list' }))
  .default([])
  .transform((list) => [...new Set(list)])
const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const timeOfDay = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time, such as 09:00')
const openingScheduleSchema = z.object({
  openTime: timeOfDay,
  closeTime: timeOfDay,
  closedDays: z.array(z.enum(weekdays)).max(6).refine(
    (days) => new Set(days).size === days.length,
    'Choose each closed day only once',
  ),
}).superRefine(({ openTime, closeTime }, context) => {
  if (closeTime <= openTime) {
    context.addIssue({
      code: 'custom',
      path: ['closeTime'],
      message: 'Closing time must be later than opening time',
    })
  }
})

const packagingFee = z.coerce.number().min(0).max(1000)
  .refine(hasPaisaPrecision, 'Packaging fees must have at most two decimal places')

export const partnerProfileSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required').max(100),
  photoUrl: z.union([imageUrl, z.literal('')]).optional(),
  address: z.string().trim().min(3, 'Address is required').max(200),
  area: z.string().trim().min(2, 'Area is required').max(80),
  openingSchedule: openingScheduleSchema,
  pickupInstructions: z.string().trim().max(500),
  bagFee: packagingFee,
  foodBoxFee: packagingFee,
})

export const partnerLocationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
})

export const listingSchema = z.object({
  itemName: z.string().trim().min(2, 'Item name is required').max(120),
  photoUrl: imageUrl,
  category: z.enum(LISTING_CATEGORIES, { message: 'Choose a food category' }),
  dietType: z.enum(DIET_TYPES, { message: 'Choose veg or non-veg' }),
  allergens: allergenList,
  halal: z.boolean().default(false),
  quantity: z.number().int().min(1).max(1000),
  originalPrice: z.number().min(0.01).max(100000)
    .refine(hasPaisaPrecision, 'Price must have at most two decimal places'),
  discountPercent: z.number().int().min(1).max(99),
  expiryDate: calendarDate,
  maxCustomersPerSlot: z.number().int().min(1).max(100),
})

export const listingStatusSchema = z.object({
  status: z.enum(['active', 'paused']),
})

export const reservationSchema = z.object({
  pickupAt: dateTime,
  quantity: z.number().int().min(1).max(20),
  packagingType: z.enum(['none', 'bag', 'foodBox']).default('none'),
})

const cartReservationItemSchema = z.object({
  listingId: z.string().regex(/^[a-f\d]{24}$/i, 'Choose a valid listing'),
  pickupAt: dateTime,
  quantity: z.number().int().min(1).max(20),
  packagingType: z.enum(['none', 'bag', 'foodBox']).default('none'),
})

export const cartReservationSchema = z.object({
  items: z.array(cartReservationItemSchema).min(1).max(20),
  voucherId: z.string().regex(/^[a-f\d]{24}$/i, 'Choose a valid voucher').optional(),
}).superRefine(({ items }, context) => {
  const listingIds = new Set()
  items.forEach((item, index) => {
    if (listingIds.has(item.listingId)) {
      context.addIssue({ code: 'custom', path: ['items', index, 'listingId'], message: 'A listing can only appear once in the cart' })
    }
    listingIds.add(item.listingId)
  })
})

export const analyticsQuerySchema = z.object({
  period: z.enum(['month', 'year']),
  date: z.string(),
}).superRefine(({ period, date }, context) => {
  if (!reportDateRange(period, date)) {
    context.addIssue({ code: 'custom', path: ['date'], message: period === 'month' ? 'Choose a valid month' : 'Choose a valid year' })
  }
})

// Optional query-string filters for GET /api/listings (M1.2). Blank values mean "no filter".
const blankToUndefined = (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value)
const optionalText = (max) => z.preprocess(blankToUndefined, z.string().trim().max(max).optional())
const optionalPrice = z.preprocess(blankToUndefined, z.coerce.number({ message: 'Enter a number' }).min(0, 'Price cannot be negative').max(1000000).optional())
const optionalCoordinate = (min, max) => z.preprocess(
  blankToUndefined,
  z.coerce.number({ message: 'Enter valid coordinates' }).min(min).max(max).optional(),
)
const optionalRadius = z.preprocess(
  blankToUndefined,
  z.coerce.number().refine((value) => [1, 5, 10, 20].includes(value), 'Choose a radius of 1, 5, 10, or 20 km').optional(),
)

//allow new parameter or change a limit
export const listingSearchSchema = z.object({
  q: optionalText(80),
  area: optionalText(80),
  category: z.preprocess(blankToUndefined, z.enum(LISTING_CATEGORIES).optional()),
  diet: z.preprocess(blankToUndefined, z.enum(DIET_TYPES).optional()),
  pickupTime: z.preprocess(blankToUndefined, z.enum(Object.keys(PICKUP_TIME_RANGES)).optional()),
  minPrice: optionalPrice,
  maxPrice: optionalPrice,
  nearLat: optionalCoordinate(-90, 90),
  nearLng: optionalCoordinate(-180, 180),
  radiusKm: optionalRadius,
}).superRefine(({ minPrice, maxPrice, nearLat, nearLng, radiusKm }, context) => {
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    context.addIssue({ code: 'custom', path: ['maxPrice'], message: 'Maximum price must be at least the minimum price' })
  }
  const nearbyParams = [nearLat, nearLng, radiusKm]
  if (nearbyParams.some((value) => value !== undefined) && nearbyParams.some((value) => value === undefined)) {
    context.addIssue({
      code: 'custom',
      path: ['nearLat'],
      message: 'A location and radius are required for nearby search',
    })
  }
})
