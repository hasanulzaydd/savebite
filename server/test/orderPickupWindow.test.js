import test from 'node:test'
import assert from 'node:assert/strict'
import { hasPickupSlotEnded, orderPickupSlotEnd } from '../src/utils/orderPickupWindow.js'

const pickupAt = new Date('2026-12-10T09:31:00+06:00')
const listing = { pickupEnd: new Date('2026-12-10T23:59:00+06:00'), pickupSlotMinutes: 30 }
const order = { pickupAt }

test('the pickup slot ends after its configured duration, not at listing expiry', () => {
  const end = orderPickupSlotEnd(order, listing)
  assert.equal(end.toISOString(), new Date('2026-12-10T10:01:00+06:00').toISOString())
})

test('no-show is unavailable before the slot ends and available at its end', () => {
  assert.equal(hasPickupSlotEnded(order, listing, new Date('2026-12-10T09:47:00+06:00')), false)
  assert.equal(hasPickupSlotEnded(order, listing, new Date('2026-12-10T10:01:00+06:00')), true)
})

test('the slot end cannot go later than listing expiry', () => {
  const end = orderPickupSlotEnd(order, { ...listing, pickupEnd: new Date('2026-12-10T09:45:00+06:00') })
  assert.equal(end.toISOString(), new Date('2026-12-10T09:45:00+06:00').toISOString())
  assert.equal(hasPickupSlotEnded(order, { ...listing, pickupEnd: end }, end), true)
})

test('legacy listings without a slot duration use their 15-minute default', () => {
  const end = orderPickupSlotEnd(order, { pickupEnd: listing.pickupEnd })
  assert.equal(end.toISOString(), new Date('2026-12-10T09:46:00+06:00').toISOString())
})
