import test from 'node:test'
import assert from 'node:assert/strict'

import {
  hasActivePlus,
  getSubscriptionPrice,
  canAccessListing,
} from '../src/services/subscription.js'

import {
  createSubscriptionSchema,
  executeSubscriptionPaymentSchema,
} from '../src/validation/subscription.schemas.js'

const now = new Date('2026-12-10T10:00:00Z')

const freeUser = {
  plan: 'free',
}

const plusUser = {
  plan: 'plus',
  subscription: {
    expiresAt: new Date('2027-01-10T10:00:00Z'),
  },
}

const expiredUser = {
  plan: 'plus',
  subscription: {
    expiresAt: new Date('2026-12-09T10:00:00Z'),
  },
}

test('Free customer does not have active Plus', () => {
  assert.equal(hasActivePlus(freeUser, now), false)
})

test('Active Plus customer has Plus benefits', () => {
  assert.equal(hasActivePlus(plusUser, now), true)
})

test('Expired Plus customer loses Plus benefits', () => {
  assert.equal(hasActivePlus(expiredUser, now), false)
})

test('Plus membership without expiry is inactive', () => {
  assert.equal(hasActivePlus({ plan: 'plus' }, now), false)
})

test('Membership expires exactly at the expiry time', () => {
  assert.equal(
    hasActivePlus({
      plan: 'plus',
      subscription: { expiresAt: now },
    }, now),
    false,
  )
})

test('Monthly subscription uses configured price', () => {
  const settings = {
    plusPriceMonthly: 100,
    plusPriceYearly: 1080,
  }

  assert.equal(getSubscriptionPrice(settings, 'monthly'), 100)
})

test('Yearly subscription uses configured price', () => {
  const settings = {
    plusPriceMonthly: 100,
    plusPriceYearly: 1080,
  }

  assert.equal(getSubscriptionPrice(settings, 'yearly'), 1080)
})

test('Invalid billing cycle is rejected', () => {
  assert.throws(() => getSubscriptionPrice({}, 'weekly'))
})

test('Plus customer can access a newly created listing', () => {
  const listing = { createdAt: now }

  assert.equal(canAccessListing(plusUser, listing, now), true)
})

test('Free customer cannot access a new listing', () => {
  const listing = { createdAt: now }

  assert.equal(canAccessListing(freeUser, listing, now), false)
})

test('Expired Plus customer cannot access a new listing', () => {
  const listing = { createdAt: now }

  assert.equal(canAccessListing(expiredUser, listing, now), false)
})

test('Free customer gains access after 15 minutes', () => {
  const listing = {
    createdAt: new Date(now.getTime() - 15 * 60 * 1000),
  }

  assert.equal(canAccessListing(freeUser, listing, now), true)
})

test('Free customer cannot access listing before 15 minutes', () => {
  const listing = {
    createdAt: new Date(now.getTime() - 14 * 60 * 1000),
  }

  assert.equal(canAccessListing(freeUser, listing, now), false)
})

test('Monthly subscription request is valid', () => {
  assert.equal(
    createSubscriptionSchema.safeParse({
      billingCycle: 'monthly',
    }).success,
    true,
  )
})

test('Yearly subscription request is valid', () => {
  assert.equal(
    createSubscriptionSchema.safeParse({
      billingCycle: 'yearly',
    }).success,
    true,
  )
})

test('Invalid subscription request is rejected', () => {
  assert.equal(
    createSubscriptionSchema.safeParse({
      billingCycle: 'weekly',
    }).success,
    false,
  )
})

test('Payment request requires a payment ID', () => {
  assert.equal(
    executeSubscriptionPaymentSchema.safeParse({}).success,
    false,
  )
})

test('Valid payment ID is accepted', () => {
  assert.equal(
    executeSubscriptionPaymentSchema.safeParse({
      paymentId: 'SIM-PAY-TEST',
    }).success,
    true,
  )
})