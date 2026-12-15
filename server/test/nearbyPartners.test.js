import assert from 'node:assert/strict'
import test from 'node:test'
import { summarizeMapPartners } from '../src/utils/nearbyPartners.js'
import { normalizePartnerLocation } from '../src/utils/partnerLocation.js'

test('summarizes every approved partner, including partners without available listings', () => {
  const approvedPartners = [
    { _id: 'shop-1', businessName: 'Olive Table', businessType: 'restaurant', location: { lat: 23.8, lng: 90.4 } },
    { _id: 'shop-2', businessName: 'Green Basket', businessType: 'supershop', location: { lat: 23.9, lng: 90.5 } },
    { _id: 'shop-3', businessName: 'Quiet Cafe', businessType: 'cafe', location: null },
  ]
  const result = summarizeMapPartners(approvedPartners, [
    {
      pickupEnd: new Date('2026-12-20T13:00:00.000Z'),
      partner: { _id: 'shop-1' },
    },
    {
      pickupEnd: new Date('2026-12-20T12:00:00.000Z'),
      partner: { _id: 'shop-1' },
    },
    {
      pickupEnd: new Date('2026-12-20T11:00:00.000Z'),
      partner: { _id: 'shop-2' },
    },
  ])

  assert.equal(result.length, 3)
  assert.deepEqual(result.map((partner) => partner.availableListingsCount), [2, 1, 0])
  assert.equal(result[0].nearestPickupEnd.toISOString(), '2026-12-20T12:00:00.000Z')
  assert.equal(result[1].businessName, 'Green Basket')
  assert.deepEqual(result[0].location, { lat: 23.8, lng: 90.4 })
  assert.equal(result[2].nearestPickupEnd, null)
  assert.equal(result[2].location, null)
})

test('omits incomplete or invalid partner map points', () => {
  assert.equal(normalizePartnerLocation({ lat: undefined, lng: undefined }), null)
  assert.equal(normalizePartnerLocation({ lat: 91, lng: 90 }), null)
  assert.deepEqual(normalizePartnerLocation({ lat: 23.8, lng: 90.4 }), { lat: 23.8, lng: 90.4 })
})
