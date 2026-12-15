import test from 'node:test'
import assert from 'node:assert/strict'
import { listingSearchSchema } from '../src/validation/listing.schemas.js'
import {
  buildAreaFilter,
  buildListingFilter,
  dhakaMinutesOfDay,
  escapeRegExp,
  slotInPickupTime,
  slotsForPickupTime,
  withListingDefaults,
} from '../src/utils/listingSearch.js'

const now = new Date('2026-12-08T10:00:00Z')
const base = { partnerIds: ['p1', 'p2'], now }

test('Free customers only see available listings after the early access period', () => {
  assert.deepEqual(buildListingFilter({}, base), {
    partner: { $in: ['p1', 'p2'] },
    status: 'active',
    quantity: { $gt: 0 },
    pickupEnd: { $gt: now },
    $or: [
      {
        createdAt: {
          $lte: new Date('2026-12-08T09:45:00Z'),
        },
      },
      {
        createdAt: null,
      },
    ],
  })
})

test('Plus customers can access available listings immediately', () => {
  assert.deepEqual(
    buildListingFilter({}, { ...base, activePlus: true }),
    {
      partner: { $in: ['p1', 'p2'] },
      status: 'active',
      quantity: { $gt: 0 },
      pickupEnd: { $gt: now },
    },
  )
})

test('filters combine into one query', () => {
  const query = buildListingFilter(
    { q: 'rice', category: 'meals', diet: 'veg', minPrice: 50, maxPrice: 200 },
    base,
  )
  assert.deepEqual(query.itemName, { $regex: 'rice', $options: 'i' })
  assert.equal(query.category, 'meals')
  assert.equal(query.dietType, 'veg')
  assert.deepEqual(query.salePrice, { $gte: 50, $lte: 200 })
})

test('a zero minimum price is still applied', () => {
  assert.deepEqual(buildListingFilter({ minPrice: 0 }, base).salePrice, { $gte: 0 })
})

test("legacy listings without category / dietType match 'other' and 'non-veg'", () => {
  assert.deepEqual(buildListingFilter({ category: 'other' }, base).category, { $in: ['other', null] })
  assert.deepEqual(buildListingFilter({ diet: 'non-veg' }, base).dietType, { $in: ['non-veg', null] })
  assert.deepEqual(withListingDefaults({ itemName: 'x' }), { itemName: 'x', category: 'other', dietType: 'non-veg' })
})

test('user text is escaped before it reaches a regular expression', () => {
  assert.equal(escapeRegExp('a.b*(c)'), 'a\\.b\\*\\(c\\)')
  assert.equal(buildListingFilter({ q: '.*' }, base).itemName.$regex, '\\.\\*')
  assert.deepEqual(buildAreaFilter('Dhanmondi'), { $regex: '^Dhanmondi$', $options: 'i' })
})

test('pickup time presets use Dhaka time (UTC+6)', () => {
  // 2026-12-08T04:00Z = 10:00 in Dhaka
  assert.equal(dhakaMinutesOfDay('2026-12-08T04:00:00Z'), 10 * 60)
  assert.equal(dhakaMinutesOfDay('2026-12-08T20:30:00Z'), 2 * 60 + 30) // next day 02:30 Dhaka
  assert.equal(slotInPickupTime({ startsAt: '2026-12-08T04:00:00Z' }, 'morning'), true)
  assert.equal(slotInPickupTime({ startsAt: '2026-12-08T06:00:00Z' }, 'morning'), false) // 12:00 is afternoon
  assert.equal(slotInPickupTime({ startsAt: '2026-12-08T06:00:00Z' }, 'afternoon'), true)
  assert.equal(slotInPickupTime({ startsAt: '2026-12-08T12:00:00Z' }, 'evening'), true) // 18:00
})

test('time filter keeps only open slots inside the chosen range', () => {
  const slots = [
    { startsAt: '2026-12-08T04:00:00Z', isFull: false }, // 10:00
    { startsAt: '2026-12-08T04:30:00Z', isFull: true }, // 10:30, full
    { startsAt: '2026-12-08T08:00:00Z', isFull: false }, // 14:00
  ]
  assert.deepEqual(slotsForPickupTime(slots, 'morning'), [slots[0]])
  assert.deepEqual(slotsForPickupTime(slots, 'evening'), [])
  assert.equal(slotsForPickupTime(slots, undefined), slots)
})

test('search query validation accepts blanks, coerces prices and rejects bad input', () => {
  const ok = listingSearchSchema.safeParse({ q: ' ', area: '', category: '', diet: 'veg', minPrice: '50', maxPrice: '' })
  assert.equal(ok.success, true)
  assert.deepEqual(JSON.parse(JSON.stringify(ok.data)), { diet: 'veg', minPrice: 50 }) // blanks become undefined
  assert.equal(listingSearchSchema.safeParse({ category: 'pizza' }).success, false)
  assert.equal(listingSearchSchema.safeParse({ pickupTime: 'midnight' }).success, false)
  assert.equal(listingSearchSchema.safeParse({ minPrice: 'abc' }).success, false)
  const reversed = listingSearchSchema.safeParse({ minPrice: '300', maxPrice: '100' })
  assert.equal(reversed.success, false)
  assert.equal(reversed.error.issues[0].path[0], 'maxPrice')
})

test('nearby search requires valid coordinates and a supported radius', () => {
  const parsed = listingSearchSchema.safeParse({
    nearLat: '23.8',
    nearLng: '90.4',
    radiusKm: '5',
  })
  assert.equal(parsed.success, true)
  assert.deepEqual(parsed.data, { nearLat: 23.8, nearLng: 90.4, radiusKm: 5 })
  assert.equal(listingSearchSchema.safeParse({ nearLat: '23.8' }).success, false)
  assert.equal(listingSearchSchema.safeParse({ nearLat: '91', nearLng: '90.4', radiusKm: '5' }).success, false)
  assert.equal(listingSearchSchema.safeParse({ nearLat: '23.8', nearLng: '90.4', radiusKm: '2' }).success, false)
})