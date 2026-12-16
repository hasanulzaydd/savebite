import test from 'node:test'
import assert from 'node:assert/strict'
import { createBkashPayment, verifyBkashPayment } from '../src/services/bkash.js'

const base = 'https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout'
const payment = { paymentId: 'p1', invoiceNumber: 'i1', amount: 100, currency: 'BDT' }
const completed = {
  statusCode: '0000', transactionStatus: 'Completed', paymentID: 'p1',
  merchantInvoiceNumber: 'i1', currency: 'BDT', amount: '100.00', trxID: 't1',
}

function mockSandbox(t, respond) {
  const env = {
    BKASH_MODE: 'sandbox', BKASH_BASE_URL: base, BKASH_USERNAME: 'test',
    BKASH_PASSWORD: 'test', BKASH_APP_KEY: 'test', BKASH_APP_SECRET: 'test',
    BKASH_CALLBACK_URL: 'https://example.org/callback',
  }
  const previous = { ...process.env }
  Object.assign(process.env, env)
  t.after(() => {
    for (const key of Object.keys(env)) {
      if (previous[key] === undefined) delete process.env[key]
      else process.env[key] = previous[key]
    }
  })
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.startsWith(base))
    const data = url.endsWith('/token/grant')
      ? { statusCode: '0000', id_token: 'test' }
      : respond(url.slice(base.length), JSON.parse(options.body))
    return { ok: true, json: async () => data }
  })
}

test('creates an invoice and restricts checkout to bKash sandbox', async t => {
  let bkashURL = 'https://sandbox.payment.bkash.com/checkout'
  mockSandbox(t, (path, body) => {
    assert.equal(path, '/create')
    assert.equal(body.merchantInvoiceNumber, 'i1')
    assert.equal(body.amount, '100.00')
    return { statusCode: '0000', paymentID: 'p1', bkashURL }
  })
  assert.equal((await createBkashPayment(100, 'i1')).checkoutUrl, bkashURL)
  bkashURL = 'https://sandbox.payment.bkash.com.example.org/'
  await assert.rejects(createBkashPayment(100, 'i1'), /checkout URL/)
})

test('verifies a completed sale', async t => {
  mockSandbox(t, path => {
    assert.equal(path, '/execute')
    return completed
  })
  assert.equal((await verifyBkashPayment(payment)).transactionId, 't1')
})

test('queries after a timeout without executing twice', async t => {
  const paths = []
  mockSandbox(t, (path, body) => {
    paths.push(path)
    assert.equal(body.paymentID, 'p1')
    if (path === '/execute') throw new Error('timeout')
    const { merchantInvoiceNumber, ...details } = completed
    return { ...details, merchantInvoice: merchantInvoiceNumber }
  })
  assert.equal((await verifyBkashPayment(payment)).transactionId, 't1')
  assert.deepEqual(paths, ['/execute', '/payment/status'])
})

test('rejects mismatched or incomplete payment details', async t => {
  let response
  mockSandbox(t, path => {
    assert.equal(path, '/payment/status')
    return response
  })
  for (const change of [
    { amount: '1' }, { currency: 'USD' }, { paymentID: 'wrong' },
    { merchantInvoiceNumber: 'wrong' }, { trxID: '' },
    { transactionStatus: 'Initiated' }, { statusCode: '9999' },
  ]) {
    response = { ...completed, ...change }
    await assert.rejects(verifyBkashPayment(payment, { queryOnly: true }), /Unable to verify/)
  }
})

import mongoose from 'mongoose'
import nodemailer from 'nodemailer'
import { Payment } from '../src/models/Payment.js'
import { User } from '../src/models/User.js'
import { bkashCallback, confirmSubscriptionPayment } from '../src/controllers/subscription.controller.js'
import { bkashCallbackSchema } from '../src/validation/subscription.schemas.js'

test('callback forwards only the payment reference and outcome', () => {
  const validatedQuery = bkashCallbackSchema.parse({
    paymentID: 'p1', status: 'success', amount: '1', redirect: 'https://example.org',
  })
  bkashCallback({ validatedQuery }, {
    set() {},
    redirect(code, url) {
      assert.equal(code, 303)
      assert.equal(new URL(url).pathname, '/customer/subscription')
      assert.equal(new URL(url).search, '?paymentId=p1&status=success')
    },
  })
  assert.equal(bkashCallbackSchema.safeParse({ paymentID: 'p1', status: 'paid' }).success, false)
})

test('a payment belonging to another account cannot be executed', async t => {
  t.mock.method(Payment, 'findOne', filter => {
    assert.equal(filter.customer, 'other')
    return null
  })
  await assert.rejects(confirmSubscriptionPayment({
    user: { _id: 'other' }, body: { paymentId: 'p1', status: 'success' },
  }, {}), /Payment not found/)
})

for (const [billingCycle, days, accepted] of [
  ['monthly', 30, true],
  ['yearly', 365, true],
  ['monthly', 30, false],
]) {
  const outcome = accepted ? 'sends one receipt' : 'survives email rejection'
  test(billingCycle + ' renewal extends once and ' + outcome, async t => {
    let executions = 0
    mockSandbox(t, () => {
      executions++
      return completed
    })
    const expiry = new Date(Date.now() + 86400000)
    const startedAt = new Date(Date.now() - 86400000)
    const customer = {
      plan: 'plus', subscription: { expiresAt: expiry, startedAt },
      name: 'Test Customer', save: async () => {}, email: 'test@example.org',
    }
    const record = { ...payment, customer: 'user', billingCycle, status: 'pending', save: async () => {} }
    t.mock.method(Payment, 'findOne', () => Object.assign(Promise.resolve(record), {
      session: async () => record,
    }))
    t.mock.method(User, 'findById', () => ({ session: async () => customer }))
    const track = t.mock.method(Payment, 'updateOne', async () => ({}))
    t.mock.method(mongoose, 'startSession', async () => ({
      withTransaction: fn => fn(), endSession: async () => {},
    }))
    const previous = process.env
    process.env = { ...previous, SMTP_HOST: 'example.org', SMTP_PORT: '587', SMTP_USER: 'test', SMTP_PASS: 'test' }
    t.after(() => { process.env = previous })
    const sendMail = t.mock.fn(async () => ({ accepted: accepted ? [customer.email] : [] }))
    t.mock.method(nodemailer, 'createTransport', () => ({ sendMail }))
    const request = { user: { _id: 'user' }, body: { paymentId: 'p1', status: 'success' } }
    if (!accepted) t.mock.method(console, 'error', () => {})
    const responses = []
    const response = { json: data => responses.push(data) }
    await confirmSubscriptionPayment(request, response)
    await confirmSubscriptionPayment(request, response)
    assert.equal(customer.subscription.startedAt, startedAt)
    assert.equal(customer.subscription.expiresAt.getTime(), expiry.getTime() + days * 86400000)
    assert.equal(record.transactionId, 't1')
    assert.equal(executions, 1)
    assert.equal(sendMail.mock.callCount(), 1)
    assert.deepEqual(responses.map(data => data.status), ['successful', 'successful'])
    assert.equal(responses[0].receiptSent, accepted)
    assert.equal(track.mock.callCount(), accepted ? 1 : 0)
    if (accepted) {
      const fields = track.mock.calls[0].arguments[1].$set
      assert.equal(fields.receiptSent, true)
      assert.ok(fields.receiptSentAt instanceof Date)
    }
    const mail = sendMail.mock.calls[0].arguments[0]
    assert.equal(mail.to, customer.email)
    assert.match(mail.subject, /bKash Sandbox/)
    assert.match(mail.text, /No real money was charged/)
    assert.match(mail.text, /Amount: BDT 100\.00/)
    assert.match(mail.text, /Invoice number: i1/)
    assert.match(mail.text, /Transaction ID: t1/)
    assert.match(mail.text, billingCycle === 'monthly' ? /Billing cycle: Monthly/ : /Billing cycle: Yearly/)
    const expiryText = customer.subscription.expiresAt.toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })
    assert.ok(mail.text.includes('Membership expiry (Dhaka time): ' + expiryText))
    assert.doesNotMatch(mail.text, /undefined|Invalid Date|simulation/i)
  })
}
