import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import http from 'node:http'
import express from 'express'
import mongoose from 'mongoose'
import customerRoutes from '../src/routes/customer.routes.js'
import { errorHandler } from '../src/middleware/error.js'
import { signToken } from '../src/utils/token.js'
import { User } from '../src/models/User.js'
import { Partner } from '../src/models/Partner.js'
import { Listing } from '../src/models/Listing.js'
import { Order } from '../src/models/Order.js'
import { Voucher } from '../src/models/Voucher.js'
import { SAFETY_REMINDER, mentionsPerishable } from '../src/services/foodbot.js'

test('perishable words are recognised', () => {
  assert.ok(mentionsPerishable('How long does leftover biryani last?'))
  assert.ok(mentionsPerishable('Can I reheat chicken twice'))
  assert.ok(mentionsPerishable('Is the doi still good'))
  assert.equal(mentionsPerishable('How do I store bread rolls?'), false)
  assert.equal(mentionsPerishable('Ideas for leftover vegetables'), false)
})

// M3.7 FoodBot through the real route, with a local stub in place of the OpenAI API.
// Opt in with RUN_FOODBOT_API_TESTS=1 while the local Compose replica set is running.
const skip = process.env.RUN_FOODBOT_API_TESTS === '1' ? false : 'Requires local MongoDB replica set'

test('FoodBot: Plus only, validated, perishable reminder added by the server', { skip }, async (t) => {
  const database = 'savebite_foodbot_test_' + randomUUID().replaceAll('-', '')
  const saved = { JWT_SECRET: process.env.JWT_SECRET, OPENAI_API_KEY: process.env.OPENAI_API_KEY, OPENAI_BASE_URL: process.env.OPENAI_BASE_URL, OPENAI_MODEL: process.env.OPENAI_MODEL }
  process.env.JWT_SECRET = randomUUID()

  // Stub OpenAI: records each request and answers with the text queued in `nextReply`.
  const requests = []
  let nextReply = ''
  const stub = http.createServer((req, res) => {
    let body = ''
    req.on('data', (chunk) => { body += chunk })
    req.on('end', () => {
      requests.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(body) })
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ id: 'x', object: 'chat.completion', created: 0, model: 'stub', choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: nextReply } }] }))
    })
  }).listen(0)
  process.env.OPENAI_BASE_URL = 'http://127.0.0.1:' + stub.address().port + '/v1'
  process.env.OPENAI_API_KEY = 'test-key'
  delete process.env.OPENAI_MODEL

  const app = express()
  app.use(express.json())
  app.use('/api/customer', customerRoutes)
  app.use(errorHandler)
  const server = app.listen(0)
  t.after(async () => {
    server.close()
    stub.close()
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    try {
      if (mongoose.connection.readyState === 1 && /^savebite_foodbot_test_[a-f0-9]{32}$/.test(mongoose.connection.name)) {
        await mongoose.connection.dropDatabase()
      }
    } finally {
      await mongoose.disconnect()
    }
  })

  await mongoose.connect('mongodb://127.0.0.1:27018/' + database + '?replicaSet=rs0', { serverSelectionTimeoutMS: 5000 })
  const base = { phone: '01700000000', passwordHash: 'x', role: 'customer' }
  const [plus, free, expired] = await User.create([
    { ...base, name: 'Plus', email: 'plus@example.org', plan: 'plus', subscription: { billingCycle: 'monthly', startedAt: new Date(), expiresAt: new Date(Date.now() + 86400000) } },
    { ...base, name: 'Free', email: 'free@example.org' },
    { ...base, name: 'Expired', email: 'expired@example.org', plan: 'plus', subscription: { billingCycle: 'monthly', startedAt: new Date(0), expiresAt: new Date(Date.now() - 1000) } },
  ])

  // The asking customer's account and orders, plus another customer's order that must never be sent.
  const fresh = await User.create({ ...base, name: 'Fresh Plus', email: 'fresh@example.org', plan: 'plus', subscription: plus.subscription })
  await User.updateOne({ _id: plus._id }, { $set: { rewardPoints: 120 } })
  const shop = await Partner.create({
    user: new mongoose.Types.ObjectId(), businessName: 'Rice House', businessType: 'restaurant', tradeLicenseNumber: 'T-1',
    address: 'Road 5', area: 'Dhanmondi', location: { lat: 23.74, lng: 90.37 }, approvalStatus: 'approved',
  })
  const biryani = new mongoose.Types.ObjectId()
  const lassi = new mongoose.Types.ObjectId()
  await Listing.collection.insertMany([
    { _id: biryani, partner: shop._id, itemName: 'Chicken Biryani Box' },
    { _id: lassi, partner: shop._id, itemName: 'Mango Lassi' },
  ])
  const day = 86400000
  const order = (customer, fields) => ({ customer, partner: shop._id, listing: biryani, quantity: 1, unitPrice: 100, totalPrice: 100, totalSavings: 50, ...fields })
  await Order.create([
    order(plus._id, { pickupAt: new Date(Date.now() + 3 * 3600000), pickupCode: '482913', status: 'confirmed', totalPrice: 300,
      items: [{ listing: biryani, quantity: 2, unitPrice: 100 }, { listing: lassi, quantity: 1, unitPrice: 100 }] }),
    order(plus._id, { pickupAt: new Date(Date.now() - 10 * day), pickupCode: '222222', status: 'completed', rating: 5 }),
    order(plus._id, { pickupAt: new Date(Date.now() - 40 * day), createdAt: new Date(Date.now() - 41 * day), pickupCode: '111111', status: 'cancelled' }),
    order(plus._id, { partner: new mongoose.Types.ObjectId(), listing: new mongoose.Types.ObjectId(), pickupAt: new Date(Date.now() - day), pickupCode: '333333', status: 'noShow' }),
    order(plus._id, { pickupAt: new Date(Date.now() - 10 * 60000), pickupCode: '777777', status: 'confirmed' }),  // inside its pickup slot now
    order(plus._id, { pickupAt: new Date(Date.now() + 5 * 3600000), pickupCode: '555555', status: 'cancelled' }),  // future but cancelled
    order(free._id, { pickupAt: new Date(Date.now() + 3600000), pickupCode: '999999', status: 'active' }),
  ])
  await Voucher.create({ customer: plus._id, code: 'SB-TEST-20', pointsSpent: 100, amount: 20, takaPer100Points: 20 })

  const url = 'http://127.0.0.1:' + server.address().port + '/api/customer/foodbot'
  const ask = async (user, body) => {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + signToken(user) }, body: JSON.stringify(body) })
    return { status: res.status, body: await res.json() }
  }
  const question = (content) => ({ messages: [{ role: 'user', content }] })

  // Free and expired Plus users get the upgrade message, and OpenAI is never called.
  for (const user of [free, expired]) {
    const res = await ask(user, question('How long does rice keep?'))
    assert.equal(res.status, 403)
    assert.match(res.body.message, /Plus/)
  }
  assert.equal(requests.length, 0)

  // Validation: empty question, or a conversation not ending in a question.
  assert.equal((await ask(plus, question('   '))).status, 400)
  assert.equal((await ask(plus, { messages: [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hello' }] })).status, 400)

  // Perishable question: the reminder comes back even when the model leaves it out.
  nextReply = '1. Cool the rice within 1 hour.\n2. Keep it in the fridge below 5 °C.\n3. Reheat until steaming hot.'
  const rice = await ask(plus, question('How long can I keep leftover biryani?'))
  assert.equal(rice.status, 200)
  assert.equal(rice.body.reply, nextReply)
  assert.equal(rice.body.safetyReminder, SAFETY_REMINDER)
  assert.equal(requests[0].url, '/v1/chat/completions')
  assert.equal(requests[0].auth, 'Bearer test-key')
  assert.equal(requests[0].body.model, 'gpt-5.4')
  assert.equal(requests[0].body.reasoning_effort, 'low')
  assert.equal(requests[0].body.max_completion_tokens, 2000)
  assert.equal(requests[0].body.messages[0].role, 'system')
  assert.match(requests[0].body.messages[0].content, /step-by-step/)
  assert.equal(requests[0].body.messages[1].content, 'How long can I keep leftover biryani?')

  // The system message carries the asking customer's live account and orders, and nothing else.
  const system = requests[0].body.messages[0].content
  assert.match(system, /Rice House/)
  assert.match(system, /Dhanmondi/)
  assert.match(system, /482913/)
  assert.match(system, /Chicken Biryani Box × 2/)
  assert.match(system, /Mango Lassi × 1/)
  assert.match(system, /confirmed/i)
  assert.match(system, /picked up/)             // completed 10 days ago is listed...
  assert.doesNotMatch(system, /222222/)         // ...without its pickup code, which is only for orders still to collect
  assert.match(system, /\d{1,2}:\d{2} [ap]m/i)   // times say am or pm
  assert.match(system, /missed \(no-show\)/)      // deleted shop and listing still render
  assert.match(system, /Reward points: 120/)
  assert.match(system, /SB-TEST-20/)
  assert.match(system, /does not deliver/i)
  assert.doesNotMatch(system, /999999/)         // another customer's order
  assert.doesNotMatch(system, /111111/)         // older than 30 days
  assert.doesNotMatch(system, /plus@example\.org/)
  assert.equal(requests[0].body.messages.length, 2)
  // Everything still to collect is listed together, even once its slot has started; cancelled orders are not.
  const toCollect = system.slice(system.indexOf('Pickups still to collect:'), system.indexOf('Recent orders'))
  assert.match(toCollect, /482913/)
  assert.match(toCollect, /777777/)
  assert.doesNotMatch(toCollect, /cancelled/)
  assert.match(system, /up to 1 hour before the pickup/i)   // matches the server's cancel cutoff

  // A customer with no orders is told so plainly, so the model has nothing to invent from.
  nextReply = 'You have no orders yet.'
  assert.equal((await ask(fresh, question('When is my next pickup?'))).status, 200)
  assert.match(requests.at(-1).body.messages[0].content, /No orders in the last 30 days\./)

  // When the model includes the reminder itself, it isn't shown twice.
  nextReply = '1. Store it in an airtight box.\n\n' + SAFETY_REMINDER
  const doubled = await ask(plus, question('Can I keep chicken curry overnight?'))
  assert.equal(doubled.body.reply, '1. Store it in an airtight box.')
  assert.equal(doubled.body.safetyReminder, SAFETY_REMINDER)

  // Non-perishable question: no reminder, even when the answer mentions cheese. Earlier turns are passed through.
  nextReply = '1. Wrap the bread.\n2. Freeze slices for up to 1 month.\n3. Add cheese if you have it.'
  const bread = await ask(plus, { messages: [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Ask me about food.' }, { role: 'user', content: 'How do I store bread?' }] })
  assert.equal(bread.status, 200)
  assert.equal(bread.body.safetyReminder, null)
  assert.equal(requests.at(-1).body.messages.length, 4)

  // No key configured: a clear 503, not a crash.
  delete process.env.OPENAI_API_KEY
  const unset = await ask(plus, question('How long does rice keep?'))
  assert.equal(unset.status, 503)
  assert.match(unset.body.message, /not set up/)
})
