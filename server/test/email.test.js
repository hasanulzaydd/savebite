import test from 'node:test'
import assert from 'node:assert/strict'
import { getMailProvider, getSenderAddress, sendMail, resetGmailTokenCache } from '../src/services/mailer.js'
import {
  buildReservationConfirmationEmail,
  buildPartnerNewReservationEmail,
  buildCancellationEmail,
  buildPartnerApplicationResultEmail,
} from '../src/services/email.js'
import { buildPickupReminderEmail, REMINDER_LEAD_MS } from '../src/services/notifications.js'
import { orderWindowEnd, orderItemNames } from '../src/utils/orderWindow.js'

const gmailEnv = {
  GMAIL_CLIENT_ID: 'id', GMAIL_CLIENT_SECRET: 'secret', GMAIL_REFRESH_TOKEN: 'refresh', GMAIL_SENDER: 'savebite@gmail.com',
}
const smtpEnv = { SMTP_HOST: 'h', SMTP_PORT: '587', SMTP_USER: 'u', SMTP_PASS: 'p' }
const message = { to: 'a@example.org', subject: 'Hi there', text: 'Plain body', html: '<p>Html body</p>' }

const jsonResponse = (body, status = 200) => ({ ok: status < 400, status, json: async () => body })

test('provider: Gmail API wins over SMTP, SMTP over simulation', () => {
  assert.equal(getMailProvider({}), 'simulated')
  assert.equal(getMailProvider(smtpEnv), 'smtp')
  assert.equal(getMailProvider({ ...smtpEnv, ...gmailEnv }), 'gmail')
  assert.equal(getMailProvider({ ...gmailEnv, GMAIL_SENDER: '' }), 'simulated')
  assert.equal(getSenderAddress(gmailEnv), 'SaveBite <savebite@gmail.com>')
})

test('simulated provider sends nothing and says so', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw new Error('no network expected') })
  const result = await sendMail(message, {})
  assert.equal(result.delivery, 'simulated')
  assert.equal(fetchMock.mock.callCount(), 0)
})

test('Gmail API: refreshes a token once, sends base64url MIME, reuses the token', async (t) => {
  resetGmailTokenCache()
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url, init })
    if (String(url).includes('oauth2.googleapis.com')) return jsonResponse({ access_token: 'tok-1', expires_in: 3600 })
    return jsonResponse({ id: 'm1' })
  })
  const first = await sendMail(message, gmailEnv)
  await sendMail(message, gmailEnv)
  assert.equal(first.delivery, 'sent')
  assert.equal(calls.length, 3, 'one token refresh, two sends')

  const tokenBody = new URLSearchParams(calls[0].init.body)
  assert.equal(tokenBody.get('grant_type'), 'refresh_token')
  assert.equal(tokenBody.get('refresh_token'), 'refresh')

  assert.equal(calls[1].url, 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send')
  assert.equal(calls[1].init.headers.Authorization, 'Bearer tok-1')
  const raw = Buffer.from(JSON.parse(calls[1].init.body).raw, 'base64url').toString()
  assert.match(raw, /^From: SaveBite <savebite@gmail\.com>/m)
  assert.match(raw, /^To: a@example\.org/m)
  assert.match(raw, /^Subject: Hi there/m)
  assert.match(raw, /Plain body/)
  assert.match(raw, /Html body/)
})

test('Gmail API: a 401 refreshes the token and retries once', async (t) => {
  resetGmailTokenCache()
  let tokens = 0
  const sendStatuses = [401, 200]
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).includes('oauth2.googleapis.com')) return jsonResponse({ access_token: `tok-${++tokens}`, expires_in: 3600 })
    return jsonResponse({}, sendStatuses.shift())
  })
  const result = await sendMail(message, gmailEnv)
  assert.equal(result.delivery, 'sent')
  assert.equal(tokens, 2)
})

test('Gmail API: errors reach the caller without leaking credentials', async (t) => {
  resetGmailTokenCache()
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).includes('oauth2.googleapis.com')) return jsonResponse({ error: 'invalid_grant' }, 400)
    return jsonResponse({})
  })
  await assert.rejects(sendMail(message, gmailEnv), (error) => {
    assert.match(error.message, /invalid_grant/)
    assert.doesNotMatch(error.message, /secret|refresh/)
    return true
  })
})

const order = {
  pickupAt: new Date('2026-12-20T10:00:00Z'), pickupCode: '482913', quantity: 2, unitPrice: 50, totalPrice: 110,
}

test('reservation confirmation carries the pickup code, window end and an escaped name', () => {
  const email = buildReservationConfirmationEmail({
    customer: { name: '<b>Rifat</b>' }, order, shopName: 'Cafe & Co', itemNames: '2 × Pastry', windowEnd: new Date('2026-12-20T12:00:00Z'),
  })
  assert.match(email.subject, /pickup code/i)
  assert.match(email.text, /Pickup code: 482913/)
  assert.match(email.text, /Pickup window closes:/)
  assert.match(email.text, /BDT 110\.00/)
  assert.match(email.html, /482913/)
  assert.match(email.html, /&lt;b&gt;Rifat&lt;\/b&gt;/)
  assert.match(email.html, /Cafe &amp; Co/)
})

test('partner alert shows the customer and order but never the pickup code', () => {
  const email = buildPartnerNewReservationEmail({ ownerName: 'Owner', customerName: 'Momo', order, itemNames: '2 × Pastry' })
  assert.match(email.text, /Customer: Momo/)
  assert.doesNotMatch(email.text + email.html, /482913/)
})

test('cancellation notices differ by who cancelled and who reads them', () => {
  const base = { order, shopName: 'Cafe', customerName: 'Momo', itemNames: '2 × Pastry' }
  assert.match(buildCancellationEmail({ ...base, recipientName: 'Momo', audience: 'customer', by: 'customer' }).text, /You cancelled/)
  assert.match(buildCancellationEmail({ ...base, recipientName: 'Momo', audience: 'customer', by: 'partner' }).subject, /shop could not fulfil/)
  const partnerCopy = buildCancellationEmail({ ...base, recipientName: 'Owner', audience: 'partner', by: 'customer' })
  assert.match(partnerCopy.text, /Customer: Momo/)
})

test('application result emails: approval, and rejection with the admin reason', () => {
  const approved = buildPartnerApplicationResultEmail({ ownerName: 'Owner', businessName: 'Cafe', approved: true })
  assert.match(approved.subject, /approved/)
  const rejected = buildPartnerApplicationResultEmail({ ownerName: 'Owner', businessName: 'Cafe', approved: false, reason: 'Licence number is unreadable' })
  assert.match(rejected.subject, /not approved/)
  assert.match(rejected.text, /Reason: Licence number is unreadable/)
})

test('reminder is 30 minutes before the window closes and says when it closes', () => {
  assert.equal(REMINDER_LEAD_MS, 30 * 60 * 1000)
  const email = buildPickupReminderEmail({
    user: { name: 'Momo' }, order, shopName: 'Cafe', itemNames: 'Pastry', windowEnd: new Date('2026-12-20T12:00:00Z'),
  })
  assert.match(email.subject, /window closes soon/)
  assert.match(email.text, /Pickup window closes:/)
  assert.match(email.html, /Pickup window closes:/)
  assert.match(buildPickupReminderEmail({ user: { name: 'Momo' }, order, shopName: 'Cafe', itemNames: 'Pastry' }).subject, /coming up/)
})

test('order window end is the earliest listing end; item names list quantities', () => {
  const multi = {
    items: [
      { quantity: 2, listing: { itemName: 'Pastry', pickupEnd: '2026-12-20T14:00:00Z' } },
      { quantity: 1, listing: { itemName: 'Bread', pickupEnd: '2026-12-20T12:00:00Z' } },
    ],
  }
  assert.equal(orderWindowEnd(multi).toISOString(), '2026-12-20T12:00:00.000Z')
  assert.equal(orderItemNames(multi), '2 × Pastry, 1 × Bread')
  const legacy = { quantity: 3, listing: { itemName: 'Rolls', pickupEnd: '2026-12-20T09:00:00Z' } }
  assert.equal(orderWindowEnd(legacy).toISOString(), '2026-12-20T09:00:00.000Z')
  assert.equal(orderItemNames(legacy), '3 × Rolls')
  assert.equal(orderWindowEnd({ listing: null }), null)
})

import { Order } from '../src/models/Order.js'
import { EmailMessage } from '../src/models/EmailMessage.js'
import { emailReservationPlaced, emailOrderCancelled, emailPartnerApplicationResult } from '../src/services/email.js'

// Order.find(...).populate(...)... resolves to `orders`, whatever the chain.
const chain = (orders) => { const q = { populate: () => q, then: (resolve, reject) => Promise.resolve(orders).then(resolve, reject) }; return q }
const fullOrder = {
  _id: 'o1', ...order,
  customer: { _id: 'c1', name: 'Momo', email: 'momo@example.org' },
  partner: { businessName: 'Cafe', user: { _id: 'p1', name: 'Owner', email: 'owner@example.org' } },
  items: [{ quantity: 2, listing: { itemName: 'Pastry', pickupEnd: '2026-12-20T12:00:00Z' } }],
}

function captureEmail(t) {
  const sent = []
  const saved = []
  t.mock.method(Order, 'find', () => chain([fullOrder]))
  t.mock.method(EmailMessage, 'create', async (doc) => { saved.push(doc); return doc })
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('unreachable') }) // simulated mode: no network
  return { sent, saved }
}

test('a placed reservation emails the customer a code and the partner an alert, and saves both', async (t) => {
  const { saved } = captureEmail(t)
  await emailReservationPlaced(['o1'])
  assert.deepEqual(saved.map((doc) => [doc.kind, doc.to, doc.delivery]), [
    ['reservation-confirmation', 'momo@example.org', 'simulated'],
    ['partner-new-reservation', 'owner@example.org', 'simulated'],
  ])
  assert.match(saved[0].text, /482913/)
  assert.equal(saved[0].user, 'c1')
  assert.equal(saved[1].user, 'p1')
})

test('customer cancellation emails both sides; a shop rejection emails only the customer', async (t) => {
  const { saved } = captureEmail(t)
  await emailOrderCancelled('o1', 'customer')
  assert.deepEqual(saved.map((doc) => doc.kind), ['cancellation-customer', 'cancellation-partner'])
  saved.length = 0
  await emailOrderCancelled('o1', 'partner')
  assert.deepEqual(saved.map((doc) => doc.kind), ['cancellation-customer'])
})

test('application result email goes to the partner owner', async (t) => {
  const { saved } = captureEmail(t)
  await emailPartnerApplicationResult({
    businessName: 'Cafe', approvalStatus: 'rejected', rejectionReason: 'Blurry licence', user: { _id: 'p1', name: 'Owner', email: 'owner@example.org' },
  })
  assert.equal(saved.length, 1)
  assert.equal(saved[0].kind, 'partner-application-result')
  assert.match(saved[0].text, /Blurry licence/)
})

test('a failing email provider never breaks the caller', async (t) => {
  t.mock.method(console, 'error', () => {})
  t.mock.method(Order, 'find', () => chain([fullOrder]))
  const create = t.mock.method(EmailMessage, 'create', async () => { throw new Error('db down') })
  await assert.doesNotReject(emailReservationPlaced(['o1']))
  await assert.doesNotReject(emailOrderCancelled('o1', 'customer'))
  assert.ok(create.mock.callCount() >= 2, 'both recipients were still tried')
})

import { Notification } from '../src/models/Notification.js'

test('partners get a bell alert for a new reservation, a cancellation and the application result', async (t) => {
  const { saved } = captureEmail(t)
  const bells = []
  t.mock.method(Notification, 'create', async (doc) => { bells.push(doc); return doc })
  await emailReservationPlaced(['o1'])
  await emailOrderCancelled('o1', 'customer')
  await emailPartnerApplicationResult({ businessName: 'Cafe', approvalStatus: 'approved', user: { _id: 'p1', name: 'Owner', email: 'owner@example.org' } })
  assert.deepEqual(bells.map((bell) => [String(bell.user), bell.title, bell.href]), [
    ['p1', 'New reservation', '/partner/orders'],
    ['p1', 'Reservation cancelled', '/partner/orders'],
    ['p1', 'Application approved', '/partner'],
  ])
  assert.ok(saved.length >= 5)
})

test('an admin block cancels with its own wording for customer and shop, and the shop is told', async (t) => {
  const { saved } = captureEmail(t)
  t.mock.method(Notification, 'create', async (doc) => doc)
  await emailOrderCancelled('o1', 'admin')
  assert.deepEqual(saved.map((doc) => doc.kind), ['cancellation-customer', 'cancellation-partner'])
  assert.match(saved[0].text, /account was blocked/)
  assert.match(saved[1].text, /account was blocked/)
})
