import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import express from 'express'
import mongoose from 'mongoose'
import authRoutes from '../src/routes/auth.routes.js'
import customerRoutes from '../src/routes/customer.routes.js'
import listingRoutes from '../src/routes/listing.routes.js'
import partnerRoutes from '../src/routes/partner.routes.js'
import adminRoutes from '../src/routes/admin.routes.js'
import notificationRoutes from '../src/routes/notification.routes.js'
import { errorHandler } from '../src/middleware/error.js'
import { signToken } from '../src/utils/token.js'
import { User } from '../src/models/User.js'
import { Order } from '../src/models/Order.js'
import { Listing } from '../src/models/Listing.js'
import { Partner } from '../src/models/Partner.js'
import { PartnerPickupSlot } from '../src/models/PartnerPickupSlot.js'
import { FraudFlag } from '../src/models/FraudFlag.js'
import { Voucher } from '../src/models/Voucher.js'
import { Settings } from '../src/models/Settings.js'
import { checkCustomerForFraud } from '../src/services/fraud.js'

// M3.4 fraud detection through the real Express routes.
// Opt in with RUN_FRAUD_API_TESTS=1 while the local Compose replica set is running.
const skip = process.env.RUN_FRAUD_API_TESTS === '1' ? false : 'Requires local MongoDB replica set'
const id = () => new mongoose.Types.ObjectId()
const HOUR = 60 * 60 * 1000

test('no-shows and cancellations raise a flag; admin blocks, dismisses and unblocks', { skip }, async (t) => {
  const database = 'savebite_fraud_test_' + randomUUID().replaceAll('-', '')
  const secret = process.env.JWT_SECRET
  process.env.JWT_SECRET = randomUUID()
  const app = express()
  app.use(express.json())
  app.use('/api/auth', authRoutes)
  app.use('/api/partner', partnerRoutes)
  app.use('/api/admin', adminRoutes)
  app.use('/api/customer', customerRoutes)
  app.use('/api/listings', listingRoutes)
  app.use('/api/notifications', notificationRoutes)
  app.use(errorHandler)

  let server
  t.after(async () => {
    server?.close()
    if (secret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = secret
    try {
      if (mongoose.connection.readyState === 1 && /^savebite_fraud_test_[a-f0-9]{32}$/.test(mongoose.connection.name)) {
        await mongoose.connection.dropDatabase()
      }
    } finally {
      await mongoose.disconnect()
    }
  })

  await mongoose.connect('mongodb://127.0.0.1:27018/' + database + '?replicaSet=rs0', { serverSelectionTimeoutMS: 5000 })
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()))

  const makeUser = async (role, index) => {
    const user = new User({ role, name: 'Test ' + role + index, email: role + index + '@example.org', phone: '0170000000' + index })
    await user.setPassword('Secret123!')
    return user.save()
  }
  const noShower = await makeUser('customer', 1)
  const canceller = await makeUser('customer', 2)
  const owner = await makeUser('partner', 3)
  const admin = await makeUser('admin', 4)
  const partnerId = id()
  await Partner.collection.insertOne({ _id: partnerId, user: owner._id, businessName: 'Test Shop', approvalStatus: 'approved', area: 'Dhanmondi' })

  server = app.listen(0)
  const base = 'http://127.0.0.1:' + server.address().port
  const call = async (path, user, { method = 'GET', body } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(user && { Authorization: 'Bearer ' + signToken(user) }) },
      body: body && JSON.stringify(body),
    })
    return { status: res.status, body: await res.json() }
  }

  const now = Date.now()
  const pastListing = id()
  const futureListing = id()
  await Listing.collection.insertMany([
    { _id: pastListing, partner: partnerId, itemName: 'Old rice', status: 'closed', quantity: 0, pickupStart: new Date(now - 4 * HOUR), pickupEnd: new Date(now - 2 * HOUR) },
    { _id: futureListing, partner: partnerId, itemName: 'Fresh bread', status: 'active', quantity: 10, pickupStart: new Date(now + 3 * HOUR), pickupEnd: new Date(now + 6 * HOUR) },
  ])
  const futurePickup = new Date(now + 3 * HOUR)
  await PartnerPickupSlot.collection.insertOne({ partner: partnerId, startsAt: futurePickup, capacity: 20, reservedCount: 10 })
  const order = (customer, listing, pickupAt, status = 'confirmed') => ({
    _id: id(), customer: customer._id, partner: partnerId, listing, quantity: 1, unitPrice: 50, totalPrice: 50,
    pickupAt, pickupCode: '123456', status, createdAt: new Date(), updatedAt: new Date(),
  })

  // Settings start at the defaults: 3 no-shows or 5 cancellations in 30 days.
  const settings = await call('/api/admin/settings', admin)
  assert.equal(settings.body.settings.fraudNoShowLimit, 3)
  assert.equal(settings.body.settings.fraudCancellationLimit, 5)

  // 1. Two no-shows: no flag. The third raises one and the admin's bell gets it.
  const noShowOrders = [1, 2, 3].map(() => order(noShower, pastListing, new Date(now - 3 * HOUR)))
  await Order.collection.insertMany(noShowOrders)
  for (const [index, o] of noShowOrders.entries()) {
    const res = await call(`/api/partner/orders/${o._id}/status`, owner, { method: 'PATCH', body: { status: 'noShow' } })
    assert.equal(res.status, 200, JSON.stringify(res.body))
    assert.equal(await FraudFlag.countDocuments({ user: noShower._id }), index < 2 ? 0 : 1)
  }
  const bell = await call('/api/notifications', admin)
  assert.equal(bell.status, 200)
  assert.equal(bell.body.notifications[0].title, 'Account flagged for review')
  assert.equal(bell.body.notifications[0].message, '3 no-shows in 30 days')
  assert.equal(bell.body.notifications[0].href, '/admin/fraud')

  // 2. Five cancellations raise a second flag, for the other customer.
  const cancelOrders = [1, 2, 3, 4, 5].map(() => order(canceller, futureListing, futurePickup))
  await Order.collection.insertMany(cancelOrders)
  for (const o of cancelOrders) {
    const res = await call(`/api/customer/orders/${o._id}/cancel`, canceller, { method: 'PATCH', body: {} })
    assert.equal(res.status, 200, JSON.stringify(res.body))
  }
  const open = await call('/api/admin/fraud-flags?status=open', admin)
  assert.equal(open.body.flags.length, 2)
  assert.equal(open.body.counts.open, 2)
  const cancelFlag = open.body.flags.find((flag) => flag.user.id === String(canceller._id))
  assert.deepEqual(cancelFlag.reasons, ['cancellations'])
  assert.equal(cancelFlag.summary, '5 cancellations in 30 days')

  // Non-admins can't see flags; a block needs a reason.
  assert.equal((await call('/api/admin/fraud-flags', noShower)).status, 403)
  const noShowFlag = open.body.flags.find((flag) => flag.user.id === String(noShower._id))
  assert.equal((await call(`/api/admin/fraud-flags/${noShowFlag.id}/block`, admin, { method: 'PATCH', body: { note: ' ' } })).status, 400)

  // 3. Detail shows recent orders.
  const detail = await call(`/api/admin/fraud-flags/${noShowFlag.id}`, admin)
  assert.equal(detail.body.orders.length, 3)
  assert.ok(detail.body.orders.every((o) => o.status === 'noShow' && o.shop === 'Test Shop'))

  // 4. Block: the customer can't log in, and their existing token stops working.
  // Their upcoming reservation is cancelled: its food goes back on sale, its slot place is freed
  // and its voucher is returned.
  const voucherId = id()
  const upcoming = { ...order(noShower, futureListing, futurePickup), voucher: voucherId }
  await Order.collection.insertOne(upcoming)
  await Voucher.collection.insertOne({ _id: voucherId, customer: noShower._id, code: 'FRAUDTEST' + randomUUID(), pointsSpent: 100, amount: 10, takaPer100Points: 10, status: 'redeemed', redeemedOrder: upcoming._id })
  const stockBefore = (await Listing.findById(futureListing)).quantity
  const slotBefore = (await PartnerPickupSlot.findOne({ partner: partnerId, startsAt: futurePickup })).reservedCount
  const blocked = await call(`/api/admin/fraud-flags/${noShowFlag.id}/block`, admin, { method: 'PATCH', body: { note: 'Repeated no-shows confirmed with shop' } })
  assert.equal(blocked.status, 200)
  assert.equal(blocked.body.flag.status, 'blocked')
  const cancelledUpcoming = await Order.findById(upcoming._id)
  assert.equal(cancelledUpcoming.status, 'cancelled')
  assert.equal(cancelledUpcoming.cancelledByAdmin, true)
  assert.equal((await Listing.findById(futureListing)).quantity, stockBefore + 1)
  assert.equal((await PartnerPickupSlot.findOne({ partner: partnerId, startsAt: futurePickup })).reservedCount, slotBefore - 1)
  assert.equal((await Voucher.findById(voucherId)).status, 'available')
  assert.equal((await call(`/api/admin/fraud-flags/${noShowFlag.id}/block`, admin, { method: 'PATCH', body: { note: 'again' } })).status, 409)
  const login = await call('/api/auth/login', null, { method: 'POST', body: { email: noShower.email, password: 'Secret123!' } })
  assert.equal(login.status, 403)
  assert.equal(login.body.message, 'This account has been blocked')
  assert.equal((await call('/api/customer/orders', noShower)).status, 403)

  // 5. Dismiss: the flag closes, the account stays active, and one more cancellation
  // doesn't re-flag on the events the admin already reviewed.
  const dismissed = await call(`/api/admin/fraud-flags/${cancelFlag.id}/dismiss`, admin, { method: 'PATCH', body: { note: 'Shop closed early those days' } })
  assert.equal(dismissed.body.flag.status, 'dismissed')
  const extra = order(canceller, futureListing, futurePickup)
  await Order.collection.insertOne(extra)
  assert.equal((await call(`/api/customer/orders/${extra._id}/cancel`, canceller, { method: 'PATCH', body: {} })).status, 200)
  assert.equal(await FraudFlag.countDocuments({ user: canceller._id, status: 'open' }), 0)

  // 6. Blocked list, unblock, and blocking a partner directly (stops listing tools).
  const list = await call('/api/admin/blocked-users', admin)
  assert.deepEqual(list.body.users.map((u) => u.id), [String(noShower._id)])
  assert.equal(list.body.users[0].blockReason, 'Repeated no-shows confirmed with shop')
  assert.equal((await call(`/api/admin/users/${noShower._id}/unblock`, admin, { method: 'PATCH' })).status, 200)
  assert.equal((await call('/api/auth/login', null, { method: 'POST', body: { email: noShower.email, password: 'Secret123!' } })).status, 200)
  // The cancellation made by the block doesn't count against the customer.
  await Settings.updateOne({}, { $set: { fraudCancellationLimit: 1 } })
  assert.equal(await checkCustomerForFraud(noShower._id), null)
  await Settings.updateOne({}, { $set: { fraudCancellationLimit: 5 } })

  assert.equal((await call(`/api/admin/users/${owner._id}/block`, admin, { method: 'PATCH', body: { note: 'Fake listings' } })).status, 200)
  assert.equal((await call('/api/partner/listings', owner)).status, 403)
  // Customers can't reserve a blocked partner's food: the shop couldn't confirm or hand it over.
  const fromBlockedShop = await call('/api/listings/reservations', canceller, {
    method: 'POST', body: { items: [{ listingId: String(futureListing), pickupAt: futurePickup.toISOString(), quantity: 1 }] },
  })
  assert.equal(fromBlockedShop.status, 409)
  assert.equal(fromBlockedShop.body.message, 'A partner in this cart is not currently approved')
  assert.equal((await call(`/api/admin/users/${admin._id}/block`, admin, { method: 'PATCH', body: { note: 'x' } })).status, 403)
})
