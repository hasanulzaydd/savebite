import test from 'node:test'
import assert from 'node:assert/strict'
import { REWARD_WINDOW_MS, shouldAwardWeeklyBonus, voucherValueForPoints } from '../src/utils/rewardRules.js'

const now = new Date('2026-12-09T12:00:00Z')

test('weekly bonus requires at least three completed pickups', () => {
  assert.equal(shouldAwardWeeklyBonus(2, null, now), false)
  assert.equal(shouldAwardWeeklyBonus(3, null, now), true)
})

test('weekly bonus cannot repeat within the previous seven days', () => {
  assert.equal(shouldAwardWeeklyBonus(3, new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000), now), false)
  assert.equal(shouldAwardWeeklyBonus(3, new Date(now.getTime() - REWARD_WINDOW_MS), now), false)
  assert.equal(shouldAwardWeeklyBonus(3, new Date(now.getTime() - REWARD_WINDOW_MS - 1), now), true)
})

test('points convert using the configured taka rate and round to paisa', () => {
  assert.equal(voucherValueForPoints(100, 10), 10)
  assert.equal(voucherValueForPoints(50, 10), 5)
  assert.equal(voucherValueForPoints(7, 10), 0.7)
})
