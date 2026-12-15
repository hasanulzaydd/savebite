import assert from 'node:assert/strict'
import test from 'node:test'
import { applyEnglishLabels } from '../src/lib/mapLabels.js'

test('prefers English and Latin map labels before falling back to local script', () => {
  const updated = []
  const map = {
    getStyle: () => ({
      layers: [
        {
          id: 'place-name',
          type: 'symbol',
          layout: { 'text-field': ['case', ['has', 'name:nonlatin'], ['get', 'name:nonlatin'], ['get', 'name_en']] },
        },
        {
          id: 'road-shield',
          type: 'symbol',
          layout: { 'text-field': ['get', 'ref'] },
        },
      ],
    }),
    setLayoutProperty: (...args) => updated.push(args),
  }

  applyEnglishLabels(map)

  assert.deepEqual(updated, [[
    'place-name',
    'text-field',
    ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name:nonlatin'], ['get', 'name'], ''],
  ]])
})
