import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BONUS_WINDOW_MS,
  bonusDue,
  pickVoucherTarget,
  pickupsTowardBonus,
  redeemProblem,
  voucherDiscountFor,
  voucherValue,
} from '../src/utils/rewardRules.js'

const now = new Date('2026-12-09T12:00:00Z')
const daysAgo = (days) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000)

test('points convert to taka at the admin rate (100 points = 10 ৳)', () => {
  assert.equal(voucherValue(100, 10), 10)
  assert.equal(voucherValue(250 - 50, 10), 20)
  assert.equal(voucherValue(300, 7.5), 22.5)
  assert.equal(voucherValue(100, 0.33), 0.33)
})

test('a conversion must be a multiple of 100, affordable, and the rate above zero', () => {
  assert.equal(redeemProblem(100, 250, 10), null)
  assert.equal(redeemProblem(200, 200, 10), null)
  assert.match(redeemProblem(50, 250, 10), /multiples of 100/)
  assert.match(redeemProblem(150, 250, 10), /multiples of 100/)
  assert.match(redeemProblem(10.5, 250, 10), /multiples of 100/)
  assert.match(redeemProblem(300, 250, 10), /enough points/)
  assert.match(redeemProblem(100, 250, 0), /not available/)
})

test('three pickups inside 7 days earn the bonus', () => {
  assert.equal(bonusDue([daysAgo(6), daysAgo(3), daysAgo(0)], null, now), true)
  assert.equal(bonusDue([daysAgo(3), daysAgo(0)], null, now), false)
})

test('pickups older than 7 days do not count', () => {
  assert.equal(pickupsTowardBonus([daysAgo(8), daysAgo(3), daysAgo(0)], null, now), 2)
  assert.equal(bonusDue([daysAgo(8), daysAgo(3), daysAgo(0)], null, now), false)
  assert.equal(pickupsTowardBonus([new Date(now.getTime() - BONUS_WINDOW_MS)], null, now), 0) // exactly 7 days ago is out
})

test('the bonus repeats, but a pickup is only counted toward one bonus', () => {
  const paidAt = daysAgo(0)
  // the three pickups behind the bonus just paid no longer count
  assert.equal(pickupsTowardBonus([daysAgo(4), daysAgo(2), daysAgo(0)], paidAt, now), 0)
  // pickups after the bonus start a new count
  const later = new Date(paidAt.getTime() + 1000)
  assert.equal(pickupsTowardBonus([daysAgo(2), daysAgo(0), later], paidAt, new Date(later.getTime() + 1000)), 1)
})

test('a voucher is used on the biggest order and never discounts below zero', () => {
  const orders = [{ id: 'a', totalPrice: 80 }, { id: 'b', totalPrice: 250 }, { id: 'c', totalPrice: 120 }]
  assert.equal(pickVoucherTarget(orders).id, 'b')
  assert.equal(pickVoucherTarget([]), null)
  assert.equal(voucherDiscountFor(50, 250), 50)
  assert.equal(voucherDiscountFor(50, 30), 30) // the extra ৳20 is not carried over
})
