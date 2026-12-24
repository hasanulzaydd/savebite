import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import express from 'express'
import mongoose from 'mongoose'
import customerRoutes, { reportUploads } from '../src/routes/customer.routes.js'
import partnerRoutes from '../src/routes/partner.routes.js'
import adminRoutes from '../src/routes/admin.routes.js'
import evidenceRoutes from '../src/routes/qualityReport.routes.js'
import { errorHandler } from '../src/middleware/error.js'
import { signToken } from '../src/utils/token.js'
import { User } from '../src/models/User.js'
import { Order } from '../src/models/Order.js'
import { Partner } from '../src/models/Partner.js'
import { Payment } from '../src/models/Payment.js'
import { RewardTransaction } from '../src/models/RewardTransaction.js'
import { QualityReport } from '../src/models/QualityReport.js'

// Opt in with RUN_TRACKER_API_TESTS=1 while the local Compose replica set is running.
// Never read the application's database URI or reuse its database.
const skip = process.env.RUN_TRACKER_API_TESTS === '1' ? false : 'Requires local MongoDB replica set'
const id = () => new mongoose.Types.ObjectId()

test('business analytics and dispute integration through authenticated routes', { skip }, async t => {
  const database = 'savebite_tracker_test_' + randomUUID().replaceAll('-', '')
  const secret = process.env.JWT_SECRET
  process.env.JWT_SECRET = randomUUID()
  const app = express()
  app.use('/api/customer', reportUploads)
  app.use(express.json())
  app.use('/api/customer', customerRoutes)
  app.use('/api/partner', partnerRoutes)
  app.use('/api/admin', adminRoutes)
  app.use('/api/quality-reports', evidenceRoutes)
  app.use(errorHandler)

  let server
  t.after(async () => {
    server?.close()
    if (secret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = secret
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === database &&
          /^savebite_tracker_test_[a-f0-9]{32}$/.test(database)) {
        await mongoose.connection.dropDatabase()
      }
    } finally {
      await mongoose.disconnect()
    }
  })

  await mongoose.connect('mongodb://127.0.0.1:27018/' + database + '?replicaSet=rs0', {
    serverSelectionTimeoutMS: 5000,
  })
  await Promise.all(Object.values(mongoose.models).map(model => model.init()))
  const users = ['customer', 'customer', 'partner', 'partner', 'admin'].map((role, index) => ({
    _id: id(), role, name: 'Test ' + index, email: index + '@example.org',
    phone: '0170000000' + index, status: 'active',
  }))
  await User.collection.insertMany(users)
  const [customer, stranger, owner, otherOwner, admin] = users
  const [shop] = await Partner.create([owner, otherOwner].map((user, index) => ({
    user: user._id, businessName: 'Test Cafe', businessType: 'cafe', tradeLicenseNumber: 'test' + index,
    address: 'Test', area: 'Test', location: { lat: 23, lng: 90 }, approvalStatus: 'approved',
    openingSchedule: { openTime: '00:00', closeTime: '23:59', closedDays: [] },
  })))
  server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))

  async function request(user, path, expected = 200, body, method = body ? 'POST' : 'GET') {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method,
      headers: {
        ...(user && { Authorization: 'Bearer ' + signToken(user) }),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    assert.equal(response.status, expected, method + ' ' + path)
    if (response.headers.get('content-type')?.startsWith('image/')) {
      assert.match(response.headers.get('cache-control'), /no-store/)
      return Buffer.from(await response.arrayBuffer())
    }
    return response.json()
  }

  const form = {
    description: 'Received spoiled food', category: 'spoiled', photoContentType: 'image/png',
    photo: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  }

  // Use fixed historical dates for accounting periods. The last test uses a fresh pickup.
  const january = '?period=month&date=2024-01'
  const february = '?period=month&date=2024-02'
  const year = '?period=year&date=2024'
  const platform = 'admin/analytics'
  const business = 'partner/analytics'
  const shopPath = platform + '/partners/' + shop._id
  const customerPath = platform + '/customers/' + customer._id
  const jan = new Date('2023-12-31T18:00:00Z')
  const feb = new Date('2024-01-31T18:00:00Z')
  const sale = {
    customer: customer._id, partner: shop._id, listing: id(), quantity: 2, unitPrice: 125,
    subtotalPrice: 250, serviceFee: 20, packagingFee: 10, voucherDiscount: 50,
    totalPrice: 230, totalSavings: 150, pickupCode: '123456', status: 'completed',
    completedAt: jan, pickupAt: jan, createdAt: jan, rating: 4,
  }
  const original = await Order.create(sale)
  await Order.create({ ...sale, status: 'cancelled', completedAt: undefined, cancelledAt: jan })
  await User.updateOne({ _id: customer._id }, { $set: { rewardPoints: 10 } })
  await RewardTransaction.create(['pickup', 'weeklyBonus', 'conversion'].map((kind, index) => ({
    customer: customer._id, kind, pointsDelta: [10, 20, -20][index], note: 'Test reward',
  })))

  await t.test('permissions, account selection and reporting boundaries', async () => {
    await request(null, 'customer/analytics', 401)
    await request(customer, platform + january, 403)
    await request(owner, 'customer/analytics', 403)
    await request(customer, 'partner/expenses' + year, 403)
    await request(owner, business + january + '&partner=' + shop._id, 400)
    await request(admin, platform + '?period=month&date=2024-13', 400)
    await request(admin, platform + '/customers/invalid', 400)
    await request(admin, platform + '/partners/' + id() + year, 404)
    assert.equal((await request(admin, platform + '/customers')).customers.length, 2)
    assert.equal((await request(admin, platform + '/partners')).partners.length, 2)
    assert.equal((await request(stranger, 'customer/analytics')).analytics.totalOrders, 0)
    assert.equal((await request(otherOwner, business + january)).analytics.revenue, 0)
  })

  await t.test('discounts, rewards and existing partner statistics are preserved', async () => {
    const { analytics } = await request(customer, 'customer/analytics')
    assert.deepEqual(analytics, (await request(admin, customerPath)).analytics)
    assert.equal(analytics.totalOrders, 2)
    assert.equal(analytics.totalSpending, 230)
    assert.equal(analytics.moneySaved, 200)
    assert.equal(analytics.mealsRescued, 2)
    assert.equal(analytics.co2SavedKg, 5) // no saved factor: 2 meals at the 2.5 kg default
    assert.equal(analytics.lifetimePointsEarned, 30)
    assert.equal(analytics.availablePoints, 10)
    const stats = (await request(owner, business + january)).analytics
    assert.equal(stats.completedOrders, 1)
    assert.equal(stats.cancelledOrders, 1)
    assert.equal(stats.mealsSold, 2)
    assert.equal(stats.peakPickupHour, '00:00')
    assert.equal(stats.averageRating, 4)
    assert.equal(stats.ratingCount, 1)
    assert.equal(stats.revenue, 210)
    assert.equal(stats.trend.length, 31)
    assert.equal(stats.trend[0].revenue, 210)
  })

  await t.test('expense ownership, corrections, history and voiding through both route groups', async () => {
    const input = { category: 'ingredients', amount: 50.25, expenseDate: '2024-01-01', description: 'Flour' }
    await request(owner, 'partner/expenses', 400, { ...input, partner: shop._id })
    await request(admin, 'admin/expenses', 400, input)
    for (const actor of [owner, admin]) {
      const isPartner = actor === owner
      const path = actor.role + '/expenses'
      const fields = isPartner ? input : { ...input, category: 'hosting', description: 'Server' }
      const { expense } = await request(actor, path, 201, fields)
      const edit = path + '/' + expense.id
      const change = { action: 'correct', amount: isPartner ? 50 : 40, reason: 'Typo' }
      if (isPartner) {
        await request(otherOwner, edit, 404, change, 'PATCH')
        await request(admin, 'admin/expenses/' + expense.id, 404, change, 'PATCH')
      }
      const corrected = await request(actor, edit, 200, change, 'PATCH')
      assert.equal(corrected.expense.history[0].amount, 50.25)
      const duplicate = await request(actor, path, 201, fields)
      const duplicatePath = path + '/' + duplicate.expense.id
      await request(actor, duplicatePath, 200, { action: 'void', reason: 'Duplicate' }, 'PATCH')
      await request(actor, duplicatePath, 409, change, 'PATCH')
      assert.equal((await request(actor, path + january)).total, change.amount)
    }
    assert.equal((await request(admin, shopPath + '/expenses' + january)).total, 50)
    assert.equal((await request(admin, shopPath + january)).analytics.netProfit, 160)
  })

  await t.test('subscriptions, service fees and later refunds are each counted once', async () => {
    // Use raw fixtures to represent the sandbox invoice field from the separate payment worktree.
    const payment = {
      customer: customer._id, currency: 'BDT', amount: 100, status: 'successful', paidAt: jan,
      billingCycle: 'monthly', method: 'bkash',
    }
    await Payment.collection.insertMany([
      {}, { paymentId: 'SIM-PAY-old' }, { status: 'pending' }, { status: 'failed' },
      { invoiceNumber: null }, { transactionId: null }, { status: 'cancelled' },
    ].map((patch, i) => ({
      ...payment, invoiceNumber: 'invoice' + i, paymentId: 'pay' + i, transactionId: 'tx' + i, ...patch,
    })))
    await QualityReport.create({
      ...form, photo: Buffer.from(form.photo, 'base64'), customer: customer._id, partner: shop._id,
      order: original._id, status: 'upheld', decision: 'refund', reviewedAt: jan, reviewedBy: admin._id,
      refundStatus: 'completed', refundAmount: 230, refundedAt: feb,
    })
    const first = (await request(admin, platform + january)).analytics
    assert.equal(first.websiteSales, 230)
    assert.equal(first.outstandingRefunds, 230)
    assert.equal(first.serviceFeeRevenue, 20)
    assert.equal(first.subscriptionRevenue, 100)
    assert.equal(first.platformRevenue, 120)
    assert.equal(first.operatingExpenses, 40)
    assert.equal(first.platformProfit, 80)
    const next = (await request(admin, platform + february)).analytics
    assert.equal(next.trend.length, 29)
    assert.equal(next.refunds, 230)
    assert.equal(next.outstandingRefunds, 0)
    assert.equal(next.platformProfit, -20)
    const annual = (await request(admin, platform + year)).analytics
    assert.equal(annual.trend.length, 12)
    assert.equal(annual.platformProfit, 60)
    assert.equal(annual.websiteSales, 0)
    assert.equal((await request(owner, business + february)).analytics.netProfit, -210)
    assert.equal((await request(owner, business + year)).analytics.netProfit, -50)
  })

  await t.test('a customer complaint changes spending only after admin confirms manual repayment', async () => {
    const now = new Date()
    const current = await Order.create({ ...sale, co2FactorKg: 0.7, pickupAt: now, createdAt: now, completedAt: now })
    const { report } = await request(customer, 'customer/orders/' + current._id + '/quality-report', 201, form)
    const path = 'admin/quality-reports/' + report.id
    const query = '?period=year&date=' + new Intl.DateTimeFormat('en', {
      timeZone: 'Asia/Dhaka', year: 'numeric',
    }).format(now)
    await request(admin, path + '/decision', 200, { decision: 'refund', adminNote: 'Reviewed' }, 'PATCH')
    const pending = (await request(customer, 'customer/analytics')).analytics
    assert.equal(pending.outstandingRefunds, 230)
    assert.equal(pending.totalSpending, 230)
    assert.equal(pending.co2SavedKg, 1.4) // the order's own factor, not the default
    assert.equal((await request(owner, business + query)).analytics.revenue, 210)
    assert.equal((await request(admin, platform + query)).analytics.serviceFeeRevenue, 20)
    await request(admin, path + '/refund', 200, { confirmed: true }, 'PATCH')
    const paid = (await request(customer, 'customer/analytics')).analytics
    assert.equal(paid.outstandingRefunds, 0)
    assert.equal(paid.totalSpending, 0)
    assert.equal(paid.moneySaved, 0)
    assert.equal(paid.mealsRescued, 0)
    assert.equal(paid.co2SavedKg, 0)
    assert.equal(paid.lifetimePointsEarned, 30)
    assert.equal((await request(owner, business + query)).analytics.revenue, 0)
    assert.equal((await request(admin, platform + query)).analytics.serviceFeeRevenue, 0)
  })
})
