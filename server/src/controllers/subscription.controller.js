import { sendSubscriptionReceipt } from '../services/email.js'
import mongoose from 'mongoose'
import { User } from '../models/User.js'
import { Payment } from '../models/Payment.js'
import { getSettings } from '../models/Settings.js'
import { HttpError } from '../utils/httpError.js'
import {
  hasActivePlus,
  getSubscriptionPrice,
} from '../services/subscription.js'
import {
  createBkashPayment,
  verifyBkashPayment,
} from '../services/bkash.js'

// Return available subscription plans
export async function getSubscriptionPlans(req, res) {
  const settings = await getSettings()

  res.json({
    plans: {
      free: {
        price: 0,
        serviceFee: settings.serviceFeeFree,
        earlyAccessMinutes: 0,
        foodBot: false,
        rewards: false,
      },
      plus: {
        monthlyPrice: settings.plusPriceMonthly,
        yearlyPrice: settings.plusPriceYearly,
        serviceFee: 0,
        earlyAccessMinutes: 15,
        foodBot: true,
        rewards: true,
      },
    },
    currency: 'BDT',
    paymentMode: process.env.BKASH_MODE,
  })
}

// Return the customer's current subscription
export async function getMySubscription(req, res) {
  const activePlus = hasActivePlus(req.user)

  res.json({
    plan: activePlus ? 'plus' : 'free',
    activePlus,
    subscription: req.user.subscription,
  })
}
// Create a pending subscription payment
export async function createSubscriptionPayment(req, res) {
  const { billingCycle } = req.body

  const settings = await getSettings()
  const amount = getSubscriptionPrice(settings, billingCycle)

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new HttpError(400, 'Invalid subscription price')
  }

  const payment = new Payment({ customer: req.user._id, billingCycle, amount })
  payment.invoiceNumber = payment._id.toString()
  let checkout
  try {
    checkout = await createBkashPayment(amount, payment.invoiceNumber)
  } catch {
    throw new HttpError(502, 'Could not start bKash checkout. Please try again.')
  }
  payment.paymentId = checkout.paymentId
  await payment.save()

  res.status(201).json({
    checkoutUrl: checkout.checkoutUrl,
    payment: {
      paymentId: payment.paymentId,
      billingCycle,
      amount,
      currency: payment.currency,
      status: payment.status,
    },
  })
}

// A browser redirect carries no SaveBite authorization header.
// Only the authenticated POST below can change a membership.
export function bkashCallback(req, res) {
  const origin = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim()
  const target = new URL('/customer/subscription', origin)
  const { paymentID, status } = req.validatedQuery
  target.searchParams.set('paymentId', paymentID)
  target.searchParams.set('status', status)
  res.set('Cache-Control', 'no-store')
  res.redirect(303, target.href)
}

export async function confirmSubscriptionPayment(req, res) {
  const { paymentId, status } = req.body
  const filter = { paymentId, customer: req.user._id, invoiceNumber: { $exists: true } }
  const payment = await Payment.findOne(filter)
  if (!payment) throw new HttpError(404, 'Payment not found')

  if (payment.status === 'successful') {
    return res.json({ status: 'successful', message: 'Payment already verified.' })
  }

  // Cancellation and failure are browser reports, never proof of payment.
  // A later verified completion can still settle this invoice.
  if (status === 'cancel' || status === 'failure') {
    const outcome = status === 'cancel' ? 'cancelled' : 'failed'
    await Payment.updateOne({ ...filter, status: 'pending' }, { $set: { status: outcome } })
    const current = await Payment.findById(payment._id)
    return res.json({ status: current.status, message: 'Payment ' + current.status + '.' })
  }

  // Keep external requests outside MongoDB's retryable transaction.
  let verified
  try {
    verified = await verifyBkashPayment(payment, { queryOnly: status === 'check' })
  } catch {
    throw new HttpError(502, 'Payment could not be verified. Check its status before paying again.')
  }

  const session = await mongoose.startSession()
  let result
  try {
    result = await session.withTransaction(async () => {
      const current = await Payment.findOne(filter).session(session)
      if (!current) throw new HttpError(404, 'Payment not found')
      if (current.status === 'successful') return null

      const customer = await User.findById(current.customer).session(session)
      if (!customer) throw new HttpError(404, 'Customer not found')
      const now = verified.paidAt
      const active = hasActivePlus(customer, now)
      const start = active ? customer.subscription.expiresAt : now
      const days = current.billingCycle === 'monthly' ? 30 : 365
      const expiresAt = new Date(start.getTime() + days * 86400000)

      current.status = 'successful'
      current.transactionId = verified.transactionId
      current.paidAt = now
      await current.save({ session })

      customer.plan = 'plus'
      customer.subscription = {
        billingCycle: current.billingCycle,
        startedAt: active ? customer.subscription.startedAt : now,
        expiresAt,
      }
      await customer.save({ session })
      return { customer, payment: current }
    })
  } finally {
    await session.endSession()
  }

  if (!result) {
    return res.json({ status: 'successful', message: 'Payment already verified.' })
  }

  let receiptSent = false
  try {
    const receipt = await sendSubscriptionReceipt({ ...result, subscription: result.customer.subscription })
    // Without an email provider the receipt is only saved in the SaveBite inbox, not sent.
    if (receipt.delivery === 'sent') {
      await Payment.updateOne(
        { _id: result.payment._id },
        { $set: { receiptSent: true, receiptSentAt: new Date() } },
      )
      receiptSent = true
    }
  } catch {
    console.error('Subscription receipt delivery or tracking failed')
  }

  res.json({
    status: 'successful',
    message: 'Payment successful! Plus membership activated.',
    plan: 'plus',
    subscription: result.customer.subscription,
    receiptSent,
  })
}

// Return the customer's subscription payment history
export async function getSubscriptionPaymentHistory(req, res) {
  const payments = await Payment.find({
    customer: req.user._id,
  })
    .sort({ createdAt: -1 })
    .select(
      'billingCycle amount currency method status paymentId transactionId paidAt receiptSent receiptSentAt createdAt',
    )
    .lean()

  res.json({ payments })
}
