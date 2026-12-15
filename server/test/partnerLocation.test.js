import assert from 'node:assert/strict'
import test from 'node:test'
import {
  distanceBetweenLocationsInKm,
  isLocationWithinRadius,
  partnerLocationQueryForRadius,
} from '../src/utils/partnerLocation.js'

test('nearby distance checks include partners inside the radius and exclude partners outside it', () => {
  const center = { lat: 23.8103, lng: 90.4125 }
  const nearby = { lat: 23.83, lng: 90.4125 }
  const distant = { lat: 23.86, lng: 90.4125 }

  assert.ok(distanceBetweenLocationsInKm(center, nearby) < 5)
  assert.equal(isLocationWithinRadius(center, nearby, 5), true)
  assert.equal(isLocationWithinRadius(center, distant, 5), false)
  assert.equal(isLocationWithinRadius(center, null, 5), false)
})

test('nearby database bounds include points across the antimeridian', () => {
  const center = { lat: 0, lng: 179.99 }
  const filter = partnerLocationQueryForRadius(center, 5)

  assert.ok(filter.$or)
  assert.equal(filter.$or.length, 2)
  assert.equal(isLocationWithinRadius(center, { lat: 0, lng: -179.99 }, 5), true)
})
