import test from 'node:test'
import { settingsSchema } from '../src/validation/admin.schemas.js'
import { listingSchema, partnerProfileSchema } from '../src/validation/listing.schemas.js'
import assert from 'node:assert/strict'
import { toBDT, toPaisa, orderFinancials, periodFinancials } from '../src/utils/financialRules.js'
import { reportingRange } from '../src/validation/analytics.schemas.js'

const order = {
  status: 'completed', completedAt: new Date('2026-01-31T17:59:59Z'),
  subtotalPrice: 250, totalPrice: 230, totalSavings: 150, quantity: 2,
  serviceFee: 20, packagingFee: 10, voucherDiscount: 50,
}
const approved = { decision: 'refund', status: 'upheld', refundStatus: 'approved', refundAmount: 230 }
const completed = { ...approved, refundStatus: 'completed', refundedAt: new Date('2026-01-31T18:00:00Z') }

test('BDT converts to exact paisa and rejects unsafe or fractional paisa', () => {
  assert.equal(toBDT(toPaisa(0.1) + toPaisa(0.2)), 0.3)
  assert.equal(toPaisa(0.29), 29)
  for (const invalid of [0.009, '20', NaN, Infinity, 1e20]) {
    assert.throws(() => toPaisa(invalid), RangeError)
  }
  assert.throws(() => toBDT(0.5), RangeError)
})

test('only completed orders contribute to sales', () => {
  for (const status of ['active', 'confirmed', 'rejected', 'cancelled', 'noShow']) {
    assert.equal(orderFinancials({ ...order, status }), null)
  }
  assert.throws(() => orderFinancials({ ...order, completedAt: null }), RangeError)
})

test('customer payment equals partner sales plus platform fee, including packaging and voucher once', () => {
  const { sale, customerSpending, moneySaved, mealsRescued } = orderFinancials(order)
  assert.equal(customerSpending, 23000)
  assert.equal(sale.partnerSales, 21000)
  assert.equal(sale.serviceFee, 2000)
  assert.equal(sale.partnerSales + sale.serviceFee, customerSpending)
  assert.equal(moneySaved, 20000)
  assert.equal(mealsRescued, 2)
})

test('older orders can use saved line items and a zero Plus service fee', () => {
  const result = orderFinancials({
    ...order, subtotalPrice: undefined, totalPrice: undefined, totalSavings: undefined, serviceFee: 0,
    items: [{ unitPrice: 125, originalUnitPrice: 200, quantity: 2 }],
  })
  assert.equal(result.sale.paid, 21000)
  assert.equal(result.sale.partnerSales, result.sale.paid)
  assert.equal(result.moneySaved, 20000)
})

test('approval leaves spending intact until manual repayment is confirmed', () => {
  const pending = orderFinancials(order, approved)
  assert.equal(pending.outstandingRefund, 23000)
  assert.equal(pending.customerSpending, 23000)
  assert.equal(pending.refund, null)
  const paid = orderFinancials(order, completed)
  assert.deepEqual(paid.refund, { ...paid.sale, date: completed.refundedAt })
  for (const field of ['outstandingRefund', 'customerSpending', 'moneySaved', 'mealsRescued']) {
    assert.equal(paid[field], 0)
  }
})

test('invalid refunds never silently reduce revenue', () => {
  for (const patch of [{ decision: 'warning' }, { status: 'rejected' }, { refundAmount: 200 }, { refundedAt: null }]) {
    assert.throws(() => orderFinancials(order, { ...completed, ...patch }), RangeError)
  }
})

test('Dhaka midnight splits monthly sales and repayments correctly', () => {
  const january = reportingRange({ period: 'month', date: '2026-01' })
  assert.ok(order.completedAt < january.end)
  assert.equal(+completed.refundedAt, +january.end)
  assert.equal(reportingRange({ period: 'year', date: '2026' }).end.toISOString(), '2026-12-31T18:00:00.000Z')
  assert.throws(() => reportingRange({ period: 'month', date: '2026-13' }), { status: 400 })
})

test('website sales exclude subscriptions and platform profit excludes partner turnover', () => {
  const amounts = {
    grossPartnerSales: 21000, grossServiceFees: 2000, partnerRefunds: 0, serviceFeeRefunds: 0,
    subscriptionRevenue: 10000, businessExpenses: 5000, operatingExpenses: 4000,
  }
  assert.deepEqual(periodFinancials(amounts), {
    partnerSales: 21000, serviceFees: 2000, websiteSales: 23000,
    partnerProfit: 16000, platformRevenue: 12000, platformProfit: 8000,
  })
  const net = periodFinancials({ ...amounts, partnerRefunds: 21000, serviceFeeRefunds: 2000 })
  assert.equal(net.websiteSales, 0)
  assert.equal(net.partnerProfit, -5000)
  assert.equal(net.platformProfit, 6000)
  assert.throws(() => periodFinancials({ ...amounts, operatingExpenses: -1 }), RangeError)
})

test('monetary settings reject fractional paisa without changing nonfinancial precision', () => {
  for (const key of ['serviceFeeFree', 'plusPriceMonthly', 'plusPriceYearly', 'rewardTakaPer100Points']) {
    const field = settingsSchema.shape[key]
    assert.equal(field.safeParse(10.125).success, false, key)
    assert.equal(field.parse(10.29), 10.29)
  }
  assert.equal(settingsSchema.shape.co2PerMealKg.parse(0.125), 0.125)
  assert.equal(settingsSchema.shape.serviceFeeFree.parse(0), 0)
})

test('listing and packaging amounts require whole paisa, including form strings', () => {
  const price = listingSchema.shape.originalPrice
  assert.equal(price.safeParse(1.005).success, false)
  assert.equal(price.parse(0.29), 0.29)
  for (const key of ['bagFee', 'foodBoxFee']) {
    const fee = partnerProfileSchema.shape[key]
    assert.equal(fee.safeParse('10.125').success, false)
    assert.equal(fee.parse('0.29'), 0.29)
    assert.equal(fee.parse('0'), 0)
  }
})

test('historical fractions round for reports and refunds preserve the original payment split', () => {
  const legacy = Object.freeze({ ...order, serviceFee: 10.125, totalPrice: 60.13 })
  const result = orderFinancials(legacy, { ...completed, refundAmount: 60.13 })
  assert.equal(result.sale.serviceFee, 1013)
  assert.equal(result.sale.partnerSales, 5000)
  assert.equal(result.sale.paid, 6013)
  assert.equal(result.refund.partnerSales + result.refund.serviceFee, 6013)
  assert.equal(result.customerSpending, 0)
  assert.equal(toBDT(orderFinancials({ ...legacy, serviceFee: 1.005 }).sale.serviceFee), 1.01)
  assert.throws(() => toPaisa(10.125), RangeError)
  assert.throws(() => orderFinancials(legacy, { ...completed, refundAmount: 60.129 }), RangeError)
})

test('legacy subtotal fallback rounds historical fees and still rejects corrupt amounts', () => {
  const legacy = { ...order, totalPrice: undefined, serviceFee: 0, packagingFee: 1.005 }
  assert.equal(orderFinancials(legacy).sale.paid, 20101)
  for (const invalid of [-0.001, NaN, Infinity, '10.125', 1e20]) {
    assert.throws(() => orderFinancials({ ...order, serviceFee: invalid }), RangeError)
  }
})

test('a historical fee-only sale uses the checkout total for a one-paisa rounding discrepancy', () => {
  const legacy = { ...order, voucherDiscount: 250, packagingFee: 0, serviceFee: 1.005, totalPrice: 1 }
  const result = orderFinancials(legacy, { ...completed, refundAmount: 1 })
  assert.equal(result.sale.serviceFee, 100)
  assert.equal(result.sale.partnerSales, 0)
  assert.equal(result.refund.serviceFee, 100)
  assert.throws(() => orderFinancials({ ...legacy, serviceFee: 1.01 }), RangeError)
  assert.throws(() => orderFinancials({ ...legacy, serviceFee: 1.025 }), RangeError)
})
