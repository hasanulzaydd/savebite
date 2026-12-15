import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateSalePrice,
  currentPickupSlotStart,
  expiryEnd,
  pickupSlotStarts,
  scheduledPickupSlotStarts,
  reportDateRange,
} from '../src/utils/listingRules.js'
import { analyticsQuerySchema, listingSchema, partnerProfileSchema, partnerLocationSchema } from '../src/validation/listing.schemas.js'
import { errorHandler } from '../src/middleware/error.js'
import { groupReservationsByShopAndSlot } from '../src/controllers/listing.controller.js'
import { createListing } from '../src/controllers/partner.controller.js'
import { cartReservationSchema } from '../src/validation/listing.schemas.js'
import { reviewSchema } from '../src/validation/order.schemas.js'
import { partnerOrderStatusSchema } from '../src/validation/order.schemas.js'
import { getReviewEligibility, REVIEW_WINDOW_MS } from '../src/utils/orderReviews.js'
import { calculateOrderSavings } from '../src/utils/orderSavings.js'
import { packagingFeeFor, totalPackagingFee } from '../src/utils/packagingFees.js'

test('calculates sale prices to two decimal places', () => {
  assert.equal(calculateSalePrice(100, 20), 80)
  assert.equal(calculateSalePrice(19.99, 15), 16.99)
})

test('creates 30-minute slots from the posting time and includes the active slot', () => {
  const slots = pickupSlotStarts('2026-06-01T10:07:25+06:00', '2026-06-01T11:08:00+06:00')
  assert.deepEqual(slots.map((slot) => slot.toISOString()), [
    '2026-06-01T04:07:25.000Z',
    '2026-06-01T04:37:25.000Z',
    '2026-06-01T05:07:25.000Z',
  ])
  assert.equal(
    currentPickupSlotStart('2026-06-01T10:07:25+06:00', '2026-06-01T10:36:00+06:00').toISOString(),
    '2026-06-01T04:07:25.000Z',
  )
  assert.equal(
    currentPickupSlotStart('2026-06-01T10:07:25+06:00', '2026-06-01T10:37:25+06:00').toISOString(),
    '2026-06-01T04:37:25.000Z',
  )
  assert.deepEqual(
    pickupSlotStarts('2026-06-01T10:00:00+06:00', '2026-06-01T10:45:00+06:00', 15 * 60 * 1000)
      .map((slot) => slot.toISOString()),
    ['2026-06-01T04:00:00.000Z', '2026-06-01T04:15:00.000Z', '2026-06-01T04:30:00.000Z'],
  )
  assert.deepEqual(pickupSlotStarts('invalid', 'also-invalid'), [])
})

test('sets expiration to the end of the selected date in Dhaka time', () => {
  assert.equal(expiryEnd('2026-06-01').toISOString(), '2026-06-01T17:59:59.999Z')
  assert.equal(expiryEnd('not-a-date'), null)
})

test('creates 30-minute slots during opening hours and skips closed weekdays', () => {
  const slots = scheduledPickupSlotStarts(
    '2026-06-01T08:00:00+06:00',
    '2026-06-03T23:59:59+06:00',
    { openTime: '09:00', closeTime: '10:30', closedDays: ['wednesday'] },
  )

  assert.deepEqual(slots.map((slot) => slot.toISOString()), [
    '2026-06-01T03:00:00.000Z',
    '2026-06-01T03:30:00.000Z',
    '2026-06-01T04:00:00.000Z',
    '2026-06-02T03:00:00.000Z',
    '2026-06-02T03:30:00.000Z',
    '2026-06-02T04:00:00.000Z',
  ])
})

test('validates structured partner hours and rejects invalid time ranges', () => {
  const profile = {
    businessName: 'Demo Bakery',
    photoUrl: '',
    address: '1 Market Road',
    area: 'Dhanmondi',
    openingSchedule: { openTime: '09:00', closeTime: '20:00', closedDays: ['friday'] },
    pickupInstructions: '',
    bagFee: '10',
    foodBoxFee: '20',
  }
  const parsed = partnerProfileSchema.safeParse(profile)
  assert.equal(parsed.success, true)
  assert.equal(parsed.data.bagFee, 10)
  assert.equal(parsed.data.foodBoxFee, 20)
  assert.equal(partnerProfileSchema.safeParse({ ...profile, bagFee: -1 }).success, false)
  assert.equal(
    partnerProfileSchema.safeParse({
      ...profile,
      openingSchedule: { ...profile.openingSchedule, closeTime: '08:00' },
    }).success,
    false,
  )
  assert.equal(
    partnerProfileSchema.safeParse({
      ...profile,
      openingSchedule: { ...profile.openingSchedule, closedDays: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] },
    }).success,
    false,
  )
})

test('validates coordinates for a partner map location', () => {
  assert.deepEqual(partnerLocationSchema.parse({ lat: 23.8103, lng: 90.4125 }), {
    lat: 23.8103,
    lng: 90.4125,
  })
  assert.equal(partnerLocationSchema.safeParse({ lat: 91, lng: 90 }).success, false)
  assert.equal(partnerLocationSchema.safeParse({ lat: 23, lng: '90' }).success, false)
})

test('requires a business address and map point before partners can post listings', async () => {
  for (const partner of [
    { address: '12 Market Road', location: null },
    { address: '', location: { lat: 23.8103, lng: 90.4125 } },
  ]) {
    await assert.rejects(
      createListing({ partner, body: {} }, {}),
      (error) => error.status === 409 && error.message.includes('business address'),
    )
  }
})

test('builds Dhaka-local month and year report ranges and rejects invalid periods', () => {
  const month = reportDateRange('month', '2026-12')
  assert.equal(month.start.toISOString(), '2026-11-30T18:00:00.000Z')
  assert.equal(month.end.toISOString(), '2026-12-31T18:00:00.000Z')
  assert.equal(reportDateRange('month', '2026-13'), null)

  const year = reportDateRange('year', '2026')
  assert.equal(year.start.toISOString(), '2025-12-31T18:00:00.000Z')
  assert.equal(year.end.toISOString(), '2026-12-31T18:00:00.000Z')
  assert.equal(reportDateRange('year', '2101'), null)
})

test('validates listing expiration dates and report filters', () => {
  const listing = {
    itemName: 'Fresh meal',
    photoUrl: 'https://example.com/meal.jpg',
    category: 'meals',
    dietType: 'veg',
    quantity: 5,
    originalPrice: 100,
    discountPercent: 20,
    expiryDate: '2026-06-01',
    maxCustomersPerSlot: 4,
  }
  assert.equal(listingSchema.safeParse(listing).success, true)
  assert.equal(listingSchema.safeParse({ ...listing, category: undefined }).success, false)
  assert.equal(listingSchema.safeParse({ ...listing, dietType: 'vegan' }).success, false)
  assert.equal(listingSchema.safeParse({ ...listing, expiryDate: '2026-02-30' }).success, false)
  assert.equal(analyticsQuerySchema.safeParse({ period: 'month', date: '2026-12' }).success, true)
  assert.equal(analyticsQuerySchema.safeParse({ period: 'month', date: '2026-13' }).success, false)
})

test('validates a unique multi-item cart with a quantity and pickup time per item', () => {
  const firstId = '507f1f77bcf86cd799439011'
  const secondId = '507f1f77bcf86cd799439012'
  const item = { listingId: firstId, pickupAt: '2026-12-08T10:00:00+06:00', quantity: 2 }
  const parsed = cartReservationSchema.safeParse({ items: [item, { ...item, listingId: secondId, packagingType: 'foodBox' }] })
  assert.equal(parsed.success, true)
  assert.equal(parsed.data.items[0].packagingType, 'none')
  assert.equal(parsed.data.items[1].packagingType, 'foodBox')
  assert.equal(cartReservationSchema.safeParse({ items: [item, item] }).success, false)
  assert.equal(cartReservationSchema.safeParse({ items: [{ ...item, quantity: 21 }] }).success, false)
  assert.equal(cartReservationSchema.safeParse({ items: [{ ...item, packagingType: 'free' }] }).success, false)
})

test('uses the partner fee once for the selected package type', () => {
  const partner = { bagFee: 12, foodBoxFee: 22 }
  assert.equal(packagingFeeFor(partner, 'none'), 0)
  assert.equal(packagingFeeFor(partner, 'bag'), 12)
  assert.equal(packagingFeeFor(partner, 'foodBox'), 22)
  assert.equal(totalPackagingFee([
    { quantity: 4, packagingFee: packagingFeeFor(partner, 'bag') },
    { quantity: 2, packagingFee: packagingFeeFor(partner, 'foodBox') },
  ]), 34)
})

test('groups cart lines into one order per shop and pickup time', () => {
  const partnerA = { _id: 'partner-a' }
  const partnerB = { _id: 'partner-b' }
  const items = [
    { partner: partnerA, pickupAt: '2026-12-08T10:00:00Z' },
    { partner: partnerA, pickupAt: '2026-12-08T10:00:00Z' },
    { partner: partnerA, pickupAt: '2026-12-08T10:15:00Z' },
    { partner: partnerB, pickupAt: '2026-12-08T10:00:00Z' },
  ]
  const groups = groupReservationsByShopAndSlot(items)
  assert.equal(groups.length, 3)
  assert.deepEqual(groups.map((group) => group.items.length), [2, 1, 1])
})

test('calculates savings from original-price snapshots and tolerates legacy items', () => {
  assert.equal(calculateOrderSavings([
    { originalUnitPrice: 10, unitPrice: 8, quantity: 2 },
    { originalUnitPrice: 5, unitPrice: 4.25, quantity: 1 },
  ]), 4.75)
  assert.equal(calculateOrderSavings([
    { listing: { originalPrice: 10 }, unitPrice: 8, quantity: 2 },
  ]), 4)
  assert.equal(calculateOrderSavings([{ unitPrice: 8, quantity: 2 }]), 0)
})

test('validates partner order status transitions', () => {
  assert.equal(
    partnerOrderStatusSchema.safeParse({ status: 'confirmed' }).success,
    true
  )

  assert.equal(
    partnerOrderStatusSchema.safeParse({
      status: 'completed',
      pickupCode: '123456',
    }).success,
    true
  )

  assert.equal(
    partnerOrderStatusSchema.safeParse({ status: 'completed' }).success,
    false
  )

  assert.equal(
    partnerOrderStatusSchema.safeParse({
      status: 'completed',
      pickupCode: '12345',
    }).success,
    false
  )

  assert.equal(
    partnerOrderStatusSchema.safeParse({
      status: 'completed',
      pickupCode: 'abcdef',
    }).success,
    false
  )

  assert.equal(
    partnerOrderStatusSchema.safeParse({ status: 'rejected' }).success,
    true
  )

  assert.equal(
    partnerOrderStatusSchema.safeParse({ status: 'noShow' }).success,
    true
  )

  assert.equal(
    partnerOrderStatusSchema.safeParse({ status: 'active' }).success,
    false
  )
})
test('validates review ratings and short review text', () => {
  const valid = { rating: 5, review: 'Fresh food and friendly service.' }
  assert.equal(reviewSchema.safeParse(valid).success, true)
  assert.equal(reviewSchema.safeParse({ ...valid, rating: 0 }).success, false)
  assert.equal(reviewSchema.safeParse({ ...valid, rating: 5.5 }).success, false)
  assert.equal(reviewSchema.safeParse({ ...valid, review: '  ' }).success, false)
  assert.equal(reviewSchema.safeParse({ ...valid, review: 'x'.repeat(501) }).success, false)
})

test('allows one review only after completion and through seven days after pickup', () => {
  const pickupAt = new Date('2026-12-01T10:00:00Z')
  const order = { status: 'completed', pickupAt }
  assert.equal(getReviewEligibility({ ...order, status: 'active' }, new Date('2026-12-02T10:00:00Z')).canReview, false)
  assert.equal(getReviewEligibility(order, new Date(pickupAt.getTime() - 1)).canReview, false)
  assert.equal(getReviewEligibility(order, pickupAt).canReview, true)
  assert.equal(getReviewEligibility(order, new Date(pickupAt.getTime() + REVIEW_WINDOW_MS)).canReview, true)
  assert.equal(getReviewEligibility(order, new Date(pickupAt.getTime() + REVIEW_WINDOW_MS + 1)).canReview, false)
  assert.equal(getReviewEligibility({ ...order, rating: 4 }, pickupAt).canReview, false)
})

test('explains when MongoDB transactions are unavailable', () => {
  const nestedError = new Error('Transaction numbers are only allowed on a replica set member or mongos')
  nestedError.code = 20
  nestedError.codeName = 'IllegalOperation'
  const error = new Error('MongoDB deployment does not support retryable writes')
  error.originalError = nestedError
  let status
  let body
  const response = {
    status(value) {
      status = value
      return this
    },
    json(value) {
      body = value
      return this
    },
  }

  errorHandler(error, {}, response, () => {})

  assert.equal(status, 503)
  assert.match(body.message, /requires MongoDB transactions/)
})
