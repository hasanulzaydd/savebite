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
import { QualityReport } from '../src/models/QualityReport.js'

// Opt in with RUN_QUALITY_API_TESTS=1 while the local Compose replica set is running.
// Never read the application's database URI or reuse its database.
const skip = process.env.RUN_QUALITY_API_TESTS === '1' ? false : 'Requires local MongoDB replica set'
const id = () => new mongoose.Types.ObjectId()

test('quality report lifecycle through authenticated Express routes', { skip }, async t => {
  const database = 'savebite_quality_test_' + randomUUID().replaceAll('-', '')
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
          /^savebite_quality_test_[a-f0-9]{32}$/.test(database)) {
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
  const orders = await Order.create([0, 0, 0, 0, 0, 90000000].map(age => ({
    customer: customer._id, partner: shop._id, listing: id(), quantity: 1, unitPrice: 250,
    totalPrice: 230, voucherDiscount: 50, packagingFee: 10, serviceFee: 20,
    pickupAt: new Date(Date.now() - age), pickupCode: '123456', completedAt: new Date(Date.now() - age),
    status: 'completed',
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
  const upload = index => 'customer/orders/' + orders[index]._id + '/quality-report'
  const ids = []
  await t.test('ownership, deadline, upload limits, duplicate prevention and order history', async () => {
    await request(null, upload(0), 401, form)
    await request(owner, upload(0), 403, form)
    await request(stranger, upload(0), 404, form)
    await request(customer, upload(5), 409, form)
    await request(customer, upload(0), 400, { ...form, photo: 'bad' })
    await request(customer, upload(0), 413, { ...form, photo: 'a'.repeat(3200000) })
    const eligible = async () => (await request(customer, 'customer/orders')).orders.filter(o => o.canReport)
    assert.equal((await eligible()).length, 5)
    for (let i = 0; i < 5; i++) {
      ids.push((await request(customer, upload(i), 201, form)).report.id)
    }
    await request(customer, upload(0), 409, form)
    assert.equal((await eligible()).length, 0)
  })

  const path = 'quality-reports/' + ids[0]
  await t.test('only the customer, business and admin can read private evidence', async () => {
    await request(null, path + '/photo', 401)
    for (const user of [customer, owner, admin]) {
      const { reports } = await request(user, user.role + '/quality-reports')
      assert.equal(reports.length, 5)
      assert.ok(reports.every(report => !report.photo))
      assert.ok(!(await request(user, user.role + '/' + path)).report.photo)
      assert.deepEqual(await request(user, path + '/photo'), Buffer.from(form.photo, 'base64'))
    }
    for (const user of [stranger, otherOwner]) {
      await request(user, path + '/photo', 404)
      await request(user, user.role + '/' + path, 404)
      assert.equal((await request(user, user.role + '/quality-reports')).reports.length, 0)
    }
  })

  const decide = (index, decision, status = 200) => request(admin,
    'admin/quality-reports/' + ids[index] + '/decision', status, { decision, adminNote: 'Reviewed' }, 'PATCH')
  await t.test('one partner reply, final decision and separate manual repayment', async () => {
    const reply = { partnerReply: 'Checking this' }
    await request(otherOwner, 'partner/' + path + '/reply', 409, reply)
    await request(owner, 'partner/' + path + '/reply', 200, reply)
    await request(owner, 'partner/' + path + '/reply', 409, reply)
    await request(customer, 'admin/' + path + '/decision', 403, { decision: 'reject', adminNote: 'Test' }, 'PATCH')
    const { report } = await decide(0, 'refund')
    assert.equal(report.refundAmount, 230)
    assert.equal(report.refundStatus, 'approved')
    assert.equal(report.refundedAt, undefined)
    await decide(0, 'refund', 409)
    const refund = 'admin/' + path + '/refund'
    await request(admin, refund, 400, { confirmed: false }, 'PATCH')
    await request(admin, refund, 200, { confirmed: true }, 'PATCH')
    await request(admin, refund, 409, { confirmed: true }, 'PATCH')
    assert.equal((await QualityReport.findById(ids[0])).refundStatus, 'completed')
    assert.equal((await Order.findById(orders[0]._id)).status, 'completed')
  })

  await t.test('concurrent upheld decisions suspend new listings until review', async () => {
    await decide(1, 'reject')
    const suspended = async () => (await request(admin, 'admin/suspended-partners')).partners
    assert.equal((await suspended()).length, 0)
    await Promise.all([decide(2, 'warning'), decide(3, 'warning')])
    assert.equal((await suspended()).length, 1)
    const listing = {
      itemName: 'Test food', photoUrl: 'https://example.org/image.jpg', category: 'meals',
      dietType: 'veg', quantity: 5, originalPrice: 100, discountPercent: 60,
      expiryDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10), maxCustomersPerSlot: 5,
    }
    await request(owner, 'partner/listings', 403, listing)
    await request(admin, 'admin/partners/' + shop._id + '/lift-suspension', 200,
      { suspensionReviewNote: 'Reviewed account' }, 'PATCH')
    await decide(4, 'warning')
    assert.equal((await suspended()).length, 0)
    await request(owner, 'partner/listings', 201, listing)
  })
})
