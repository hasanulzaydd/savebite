import assert from 'node:assert/strict'
import test from 'node:test'
import { distanceInKm, groupNearbyPartners } from '../src/lib/nearbyPartners.js'

test('returns partners ordered by distance with their counts and nearest deadline', () => {
  const center = { lat: 23.8103, lng: 90.4125 }
  const partners = [
    { id: 'shop-1', businessName: 'Olive Table', location: center, availableListingsCount: 2, nearestPickupEnd: '2026-12-20T12:00:00.000Z' },
    { id: 'shop-2', businessName: 'Green Basket', location: { lat: 23.811, lng: 90.4125 }, availableListingsCount: 1, nearestPickupEnd: '2026-12-20T13:00:00.000Z' },
  ]

  const result = groupNearbyPartners(partners, center)

  assert.equal(result.partners.length, 2)
  assert.equal(result.partners[0].availableListingsCount, 2)
  assert.equal(result.partners[0].nearestPickupEnd, '2026-12-20T12:00:00.000Z')
  assert.equal(result.partners[0].distanceKm, 0)
})

test('includes partners at any distance and counts those without resolved locations', () => {
  const center = { lat: 23.8103, lng: 90.4125 }
  const result = groupNearbyPartners([
    { id: 'near', businessName: 'Near', location: center, availableListingsCount: 2, nearestPickupEnd: '2026-12-20T13:00:00.000Z' },
    { id: 'far', businessName: 'Far', location: { lat: 24, lng: 90.4125 }, availableListingsCount: 1, nearestPickupEnd: '2026-12-20T14:00:00.000Z' },
    { id: 'unknown', businessName: 'Unknown', location: null, availableListingsCount: 1, nearestPickupEnd: '2026-12-20T15:00:00.000Z' },
  ], center)

  assert.deepEqual(result.partners.map((partner) => partner.id), ['near', 'far'])
  assert.equal(result.unlocatedPartnerCount, 1)
  assert.ok(distanceInKm(center, { lat: 24, lng: center.lng }) > 10)
})

test('keeps located partners with no available listings', () => {
  const center = { lat: 23.8103, lng: 90.4125 }
  const result = groupNearbyPartners([
    { id: 'zero', businessName: 'Quiet Cafe', location: center, availableListingsCount: 0, nearestPickupEnd: null },
  ], center)

  assert.equal(result.partners.length, 1)
  assert.equal(result.partners[0].availableListingsCount, 0)
  assert.equal(result.partners[0].nearestPickupEnd, null)
})
