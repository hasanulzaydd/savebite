import assert from 'node:assert/strict'
import test from 'node:test'
import { buildSearchQuery } from '../src/lib/listingOptions.js'

test('adds the selected origin and radius only when nearby filtering is enabled', () => {
  assert.equal(
    buildSearchQuery({ q: 'soup' }, {
      enabled: true,
      radiusKm: 5,
      location: { lat: 23.8, lng: 90.4 },
    }),
    '?q=soup&nearLat=23.8&nearLng=90.4&radiusKm=5',
  )
  assert.equal(
    buildSearchQuery({}, {
      enabled: false,
      radiusKm: 5,
      location: { lat: 23.8, lng: 90.4 },
    }),
    '',
  )
})
