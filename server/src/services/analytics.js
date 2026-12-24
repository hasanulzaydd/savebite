import { Order } from '../models/Order.js'
import { Partner } from '../models/Partner.js'
import { Payment } from '../models/Payment.js'
import { QualityReport } from '../models/QualityReport.js'
import { RewardTransaction } from '../models/RewardTransaction.js'
import { DEFAULT_CO2_PER_MEAL_KG } from '../models/Settings.js'
import { User } from '../models/User.js'
import { HttpError } from '../utils/httpError.js'
import { orderFinancials, periodFinancials, toBDT, toPaisa } from '../utils/financialRules.js'
import { analyticsIdSchema, reportingRange } from '../validation/analytics.schemas.js'
import { expenseBreakdown } from './expenses.js'

function requireRole(actor, ...roles) {
  if (!actor?._id) throw new HttpError(401, 'Please log in')
  if (!roles.includes(actor.role)) throw new HttpError(403, 'Access denied')
}

function checkedId(value) {
  const result = analyticsIdSchema.safeParse(String(value))
  if (!result.success) throw new HttpError(400, 'Invalid record ID')
  return result.data
}

export async function customerDirectory(actor) {
  requireRole(actor, 'admin')
  return User.find({ role: 'customer' }).select('_id name').sort({ name: 1, _id: 1 }).lean()
}

export async function businessDirectory(actor) {
  requireRole(actor, 'admin')
  return Partner.find().select('_id businessName area approvalStatus').sort({ businessName: 1, _id: 1 }).lean()
}

// Only join the financial fields. Evidence photos never enter the report pipeline.
const refundLookup = {
  $lookup: {
    from: QualityReport.collection.name, localField: '_id', foreignField: 'order', as: 'reports',
    pipeline: [{ $project: { status: 1, decision: 1, refundStatus: 1, refundAmount: 1, refundedAt: 1 } }],
  },
}

export async function customerAnalytics(actor, customerId) {
  requireRole(actor, 'customer', 'admin')
  if (actor.role === 'customer' && customerId !== undefined) throw new HttpError(403, 'Access denied')
  const id = actor.role === 'admin' ? checkedId(customerId) : actor._id
  const customer = await User.findOne({ _id: id, role: 'customer' }).select('name rewardPoints').lean()
  if (!customer) throw new HttpError(404, 'Customer not found')
  const filter = { customer: customer._id }
  const [totalOrders, earnings] = await Promise.all([
    Order.countDocuments(filter),
    RewardTransaction.aggregate([
      { $match: { ...filter, kind: { $in: ['pickup', 'weeklyBonus'] }, pointsDelta: { $gt: 0 } } },
      { $group: { _id: null, points: { $sum: '$pointsDelta' } } },
    ]),
  ])
  const orders = Order.aggregate([
    { $match: { ...filter, status: 'completed' } }, refundLookup,
  ]).cursor()
  let spent = 0
  let saved = 0
  let mealsRescued = 0
  let co2SavedKg = 0
  let outstanding = 0
  for await (const order of orders) {
    const result = orderFinancials(order, order.reports[0])
    spent += result.customerSpending
    saved += result.moneySaved
    mealsRescued += result.mealsRescued
    // Older orders use the fixed default, so a settings change never alters them.
    co2SavedKg += result.mealsRescued * (order.co2FactorKg ?? DEFAULT_CO2_PER_MEAL_KG)
    outstanding += result.outstandingRefund
  }
  return {
    id: customer._id, name: customer.name, totalOrders, mealsRescued,
    co2SavedKg: Math.round(co2SavedKg * 100) / 100,
    totalSpending: toBDT(spent), moneySaved: toBDT(saved), outstandingRefunds: toBDT(outstanding),
    lifetimePointsEarned: earnings[0]?.points ?? 0, availablePoints: customer.rewardPoints ?? 0,
  }
}

const dhaka = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
})

function periodKey(date, period) {
  return dhaka.format(date).slice(0, period === 'year' ? 7 : 10)
}

function emptyTotals() {
  return {
    totalOrders: 0, completedOrders: 0, cancelledOrders: 0,
    grossPartnerSales: 0, grossServiceFees: 0, partnerRefunds: 0, serviceFeeRefunds: 0,
    subscriptionRevenue: 0, businessExpenses: 0, operatingExpenses: 0,
  }
}

function present(totals, platform) {
  const net = periodFinancials(totals)
  const counts = {
    totalOrders: totals.totalOrders, completedOrders: totals.completedOrders,
    cancelledOrders: totals.cancelledOrders,
  }
  if (!platform) return {
    ...counts, grossSales: toBDT(totals.grossPartnerSales), refunds: toBDT(totals.partnerRefunds),
    revenue: toBDT(net.partnerSales), expenses: toBDT(totals.businessExpenses),
    netProfit: toBDT(net.partnerProfit),
  }
  return {
    ...counts, websiteSales: toBDT(net.websiteSales),
    refunds: toBDT(totals.partnerRefunds + totals.serviceFeeRefunds),
    serviceFeeRevenue: toBDT(net.serviceFees), subscriptionRevenue: toBDT(totals.subscriptionRevenue),
    platformRevenue: toBDT(net.platformRevenue), operatingExpenses: toBDT(totals.operatingExpenses),
    platformProfit: toBDT(net.platformProfit),
  }
}

async function performance(actor, query, business) {
  const { period, date, start, end } = reportingRange(query)
  const platform = !business
  const scope = platform ? {} : { partner: business._id }
  const range = { $gte: start, $lt: end }
  const rows = new Map()
  // Include empty days/months so a chart shows gaps in activity.
  for (let time = +start; time < +end; time += 86400000) {
    const key = periodKey(new Date(time), period)
    if (!rows.has(key)) rows.set(key, emptyTotals())
  }
  const bucket = timestamp => rows.get(periodKey(timestamp, period))

  // Count reservations, pickups and cancellations on their respective event dates.
  const orders = Order.find({ ...scope, $or: [
    { createdAt: range }, { status: 'completed', completedAt: range }, { status: 'cancelled', cancelledAt: range },
  ] }).lean().cursor()
  for await (const order of orders) {
    if (order.createdAt >= start && order.createdAt < end) bucket(order.createdAt).totalOrders++
    if (order.status === 'cancelled' && order.cancelledAt >= start && order.cancelledAt < end) {
      bucket(order.cancelledAt).cancelledOrders++
    }
    if (order.status === 'completed' && order.completedAt >= start && order.completedAt < end) {
      const { sale } = orderFinancials(order)
      const row = bucket(sale.date)
      row.completedOrders++
      row.grossPartnerSales += sale.partnerSales
      row.grossServiceFees += sale.serviceFee
    }
  }

  // Start from repayment dates so refunds on older orders are included.
  const refunds = QualityReport.aggregate([
    { $match: { ...scope, refundStatus: 'completed', refundedAt: range } },
    { $project: { order: 1, partner: 1, status: 1, decision: 1, refundStatus: 1, refundAmount: 1, refundedAt: 1 } },
    { $lookup: { from: Order.collection.name, localField: 'order', foreignField: '_id', as: 'orders' } },
  ]).cursor()
  for await (const report of refunds) {
    const order = report.orders[0]
    if (order?.status !== 'completed' || !order.partner.equals(report.partner)) {
      throw new HttpError(409, 'A repayment needs its original completed order')
    }
    const { refund } = orderFinancials(order, report)
    const row = bucket(refund.date)
    row.partnerRefunds += refund.partnerSales
    row.serviceFeeRefunds += refund.serviceFee
  }

  // A balance at period end, not a deduction from sales. Include approvals
  // from earlier periods that had not yet been repaid by this cutoff.
  const [pending] = await QualityReport.aggregate([
    { $match: {
      ...scope, decision: 'refund', status: 'upheld', reviewedAt: { $lt: end },
      $or: [{ refundStatus: 'approved' }, { refundStatus: 'completed', refundedAt: { $gte: end } }],
    } },
    { $group: { _id: null, paisa: { $sum: { $round: [{ $multiply: ['$refundAmount', 100] }, 0] } } } },
  ])

  const expenses = await expenseBreakdown(actor, query, business && actor.role === 'admin' ? business._id : undefined)
  for (const entry of expenses) {
    rows.get(entry._id)[platform ? 'operatingExpenses' : 'businessExpenses'] = entry.amountPaisa
  }

  if (platform) {
    // Sandbox integration records have a merchant invoice. Legacy simulations do not.
    const payments = Payment.aggregate([
      { $match: {
        status: 'successful', paidAt: range, currency: 'BDT',
        invoiceNumber: { $type: 'string', $ne: '' },
        paymentId: { $type: 'string', $ne: '', $not: /^SIM-PAY-/ },
        transactionId: { $type: 'string', $ne: '' },
      } },
      { $project: { paidAt: 1, amount: 1 } },
    ]).cursor()
    for await (const payment of payments) {
      bucket(payment.paidAt).subscriptionRevenue += toPaisa(payment.amount)
    }
  }

  const totals = emptyTotals()
  const trend = []
  for (const [key, row] of rows) {
    for (const field of Object.keys(totals)) totals[field] += row[field]
    trend.push({ date: key, ...present(row, platform) })
  }
  return {
    period, date, outstandingRefunds: toBDT(pending?.paisa ?? 0), currency: 'BDT', ...present(totals, platform), trend,
    ...(platform ? { subscriptionMode: 'sandbox' } : { business }),
  }
}

export async function partnerAnalytics(actor, query, businessId) {
  requireRole(actor, 'partner', 'admin')
  if (actor.role === 'partner' && businessId !== undefined) throw new HttpError(403, 'Access denied')
  const filter = actor.role === 'admin'
    ? { _id: checkedId(businessId) }
    : { user: actor._id, approvalStatus: 'approved' }
  const business = await Partner.findOne(filter).select('businessName area').lean()
  if (!business) throw new HttpError(404, 'Business not found')
  return performance(actor, query, business)
}

export async function platformAnalytics(actor, query) {
  requireRole(actor, 'admin')
  return performance(actor, query)
}
