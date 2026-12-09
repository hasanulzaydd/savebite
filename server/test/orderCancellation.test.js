import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CANCEL_CUTOFF_MS,
  cancellationBlockReason,
  getCancellationEligibility,
  orderGroup,
  orderLines,
} from '../src/utils/orderCancellation.js'

const now = new Date('2026-12-08T10:00:00Z')
const pickupIn = (minutes) => new Date(now.getTime() + minutes * 60 * 1000)

test('an active or confirmed reservation can be cancelled until one hour before pickup', () => {
  for (const status of ['active', 'confirmed']) {
    assert.equal(getCancellationEligibility({ status, pickupAt: pickupIn(180) }, now).canCancel, true)
    assert.equal(getCancellationEligibility({ status, pickupAt: pickupIn(61) }, now).canCancel, true)
    assert.equal(getCancellationEligibility({ status, pickupAt: pickupIn(60) }, now).canCancel, true) // exactly 1 hour
    assert.equal(getCancellationEligibility({ status, pickupAt: pickupIn(59) }, now).canCancel, false)
    assert.equal(getCancellationEligibility({ status, pickupAt: pickupIn(-30) }, now).canCancel, false)
  }
})

test('orders that are no longer reservations cannot be cancelled', () => {
  for (const status of ['completed', 'noShow', 'cancelled', 'rejected']) {
    assert.equal(getCancellationEligibility({ status, pickupAt: pickupIn(600) }, now).canCancel, false)
  }
})

test('the cancel deadline is exactly one hour before pickup', () => {
  const { cancelDeadline } = getCancellationEligibility({ status: 'active', pickupAt: pickupIn(180) }, now)
  assert.equal(cancelDeadline.getTime(), pickupIn(180).getTime() - CANCEL_CUTOFF_MS)
})

test('explains why a cancellation is refused', () => {
  assert.equal(cancellationBlockReason({ status: 'active', pickupAt: pickupIn(120) }, now), null)
  assert.match(cancellationBlockReason({ status: 'completed', pickupAt: pickupIn(120) }, now), /active reservations/)
  assert.match(cancellationBlockReason({ status: 'active', pickupAt: pickupIn(30) }, now), /1 hour before pickup/)
})

test('statuses map to the four history groups', () => {
  assert.equal(orderGroup('active'), 'active')
  assert.equal(orderGroup('confirmed'), 'active')
  assert.equal(orderGroup('completed'), 'completed')
  assert.equal(orderGroup('noShow'), 'missed')
  assert.equal(orderGroup('cancelled'), 'cancelled')
  assert.equal(orderGroup('rejected'), 'cancelled')
})

test('order lines cover multi-item and legacy single-listing orders', () => {
  const multi = orderLines({
    items: [{ listing: { _id: 'l1', itemName: 'Bread' }, quantity: 2, unitPrice: 80 }],
  })
  assert.deepEqual(multi, [{ listingId: 'l1', itemName: 'Bread', quantity: 2, unitPrice: 80 }])
  const legacy = orderLines({ listing: { _id: 'l2', itemName: 'Rice' }, quantity: 1, unitPrice: 120 })
  assert.deepEqual(legacy, [{ listingId: 'l2', itemName: 'Rice', quantity: 1, unitPrice: 120 }])
  assert.equal(orderLines({ listing: 'l3', quantity: 1, unitPrice: 50 })[0].listingId, 'l3')
})
