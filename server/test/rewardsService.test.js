import test, { beforeEach, mock } from 'node:test'
import assert from 'node:assert/strict'
import { RewardTransaction } from '../src/models/RewardTransaction.js'
import { User } from '../src/models/User.js'
import { awardPickupPoints } from '../src/services/rewards.js'

// An in-memory stand-in for the reward ledger and the user, so the award logic runs without MongoDB.
let ledger
let balance
let plan

beforeEach(() => {
  mock.restoreAll()
  ledger = []
  balance = 0
  plan = 'plus'

  mock.method(User, 'findById', () => ({
    select: () => ({ lean: async () => ({ _id: 'c1', plan }) }),
  }))
  mock.method(User, 'updateOne', async (_filter, update) => { balance += update.$inc.rewardPoints })
  mock.method(RewardTransaction, 'create', async (entry) => {
    if (entry.order && ledger.some((row) => String(row.order) === String(entry.order) && row.type === entry.type)) {
      throw Object.assign(new Error('duplicate'), { code: 11000 })
    }
    ledger.push({ ...entry, createdAt: new Date() })
  })
  mock.method(RewardTransaction, 'findOne', ({ type }) => ({
    sort: () => ({
      select: () => ({
        lean: async () => ledger.filter((row) => row.type === type).at(-1) || null,
      }),
    }),
  }))
  mock.method(RewardTransaction, 'find', ({ type, createdAt }) => ({
    select: () => ({
      lean: async () => ledger.filter((row) => row.type === type && row.createdAt > createdAt.$gt),
    }),
  }))
})

test('a Plus customer earns 10 points for a completed pickup', async () => {
  assert.equal(await awardPickupPoints({ _id: 'o1', customer: 'c1' }), 10)
  assert.equal(balance, 10)
  assert.deepEqual(ledger.map((row) => [row.type, row.points]), [['pickup', 10]])
})

test('a free customer earns nothing', async () => {
  plan = 'free'
  assert.equal(await awardPickupPoints({ _id: 'o1', customer: 'c1' }), 0)
  assert.equal(balance, 0)
  assert.equal(ledger.length, 0)
})

test('marking the same order picked up twice does not pay twice', async () => {
  await awardPickupPoints({ _id: 'o1', customer: 'c1' })
  assert.equal(await awardPickupPoints({ _id: 'o1', customer: 'c1' }), 0)
  assert.equal(balance, 10)
})

test('the third pickup in a week adds the 20-point bonus, then the count starts again', async () => {
  assert.equal(await awardPickupPoints({ _id: 'o1', customer: 'c1' }), 10)
  assert.equal(await awardPickupPoints({ _id: 'o2', customer: 'c1' }), 10)
  assert.equal(await awardPickupPoints({ _id: 'o3', customer: 'c1' }), 30)
  assert.equal(balance, 50)
  // pickups 4 and 5 are not enough for a second bonus; the sixth is
  await new Promise((resolve) => setTimeout(resolve, 5))
  assert.equal(await awardPickupPoints({ _id: 'o4', customer: 'c1' }), 10)
  assert.equal(await awardPickupPoints({ _id: 'o5', customer: 'c1' }), 10)
  assert.equal(await awardPickupPoints({ _id: 'o6', customer: 'c1' }), 30)
  assert.equal(balance, 100)
  assert.equal(ledger.filter((row) => row.type === 'bonus').length, 2)
})
