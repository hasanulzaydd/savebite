import test from 'node:test'
import assert from 'node:assert/strict'
import { canReportOrder, fullRefundAmount, upheldReportFilter } from '../src/utils/qualityReportRules.js'
import {
  createQualityReportSchema, partnerReplySchema, reportDecisionSchema,
  confirmRefundSchema, liftSuspensionSchema,
} from '../src/validation/qualityReport.schemas.js'

const now = new Date('2026-12-17T12:00:00Z')
const day = 86400000
const order = { status: 'completed', pickupAt: new Date(+now - 2 * day), completedAt: now }

test('the 24-hour window starts at actual pickup and excludes the deadline', () => {
  assert.ok(canReportOrder(order, now))
  assert.ok(canReportOrder(order, new Date(+now + day - 1)))
  assert.equal(canReportOrder(order, new Date(+now + day)), false)
})

test('invalid completion dates and unfinished orders are ineligible', () => {
  for (const completedAt of [null, undefined, 'invalid', new Date(+now + 1)]) {
    assert.equal(canReportOrder({ ...order, completedAt }, now), false)
  }
  for (const status of ['active', 'confirmed', 'noShow', 'cancelled', 'rejected']) {
    assert.equal(canReportOrder({ ...order, status }, now), false)
  }
})

test('full refunds use the saved total including fees and discount exactly once', () => {
  assert.equal(fullRefundAmount({
    subtotalPrice: 250, voucherDiscount: 50, serviceFee: 20, packagingFee: 10, totalPrice: 230,
  }), 230)
  for (const totalPrice of [undefined, null, 0, -10, NaN, Infinity, 10.123]) {
    assert.equal(fullRefundAmount({ totalPrice }), null)
  }
})

test('rolling count includes only upheld decisions after the latest review or 30-day cutoff', () => {
  for (const days of [3, 30, 45]) {
    const filter = upheldReportFilter({ _id: 'shop', suspensionLiftedAt: new Date(+now - days * day) }, now)
    assert.deepEqual(filter, {
      partner: 'shop', status: 'upheld',
      reviewedAt: { $gt: new Date(+now - Math.min(days, 30) * day), $lte: now },
    })
  }
})

test('submission validates the description, image type and decoded size, and rejects forged fields', () => {
  const input = {
    category: 'spoiled', description: '  Spoiled bread  ', photoContentType: 'image/png',
    photo: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  }
  const parsed = createQualityReportSchema.parse(input)
  assert.equal(parsed.description, 'Spoiled bread')
  assert.ok(Buffer.isBuffer(parsed.photo))
  for (const patch of [
    { category: 'invalid' }, { description: ' short ' }, { description: 'x'.repeat(501) },
    { photo: undefined }, { photo: 'bad' }, { photoContentType: 'image/jpeg' },
    { photo: Buffer.alloc(2 * 1024 * 1024 + 1).toString('base64') }, { status: 'upheld' },
  ]) {
    assert.equal(createQualityReportSchema.safeParse({ ...input, ...patch }).success, false)
  }
})

test('replies and decisions need meaningful text and repayment needs explicit confirmation', () => {
  assert.equal(partnerReplySchema.safeParse({ partnerReply: ' ' }).success, false)
  assert.equal(reportDecisionSchema.safeParse({ decision: 'refund', adminNote: ' ' }).success, false)
  assert.equal(reportDecisionSchema.safeParse({ decision: 'refund', adminNote: 'OK', refundAmount: 500 }).success, false)
  assert.equal(confirmRefundSchema.safeParse({ confirmed: false }).success, false)
  assert.equal(liftSuspensionSchema.safeParse({ suspensionReviewNote: ' ' }).success, false)
})
