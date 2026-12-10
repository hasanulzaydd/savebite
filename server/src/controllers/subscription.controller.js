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
  executeBkashPayment,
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

  const bkashPayment = createBkashPayment(amount)

  const payment = await Payment.create({
    customer: req.user._id,
    billingCycle,
    amount,
    currency: 'BDT',
    method: 'bkash',
    status: 'pending',
    paymentId: bkashPayment.paymentId,
  })

  res.status(201).json({
    message: 'Simulated bKash payment created',
    payment: {
      paymentId: payment.paymentId,
      billingCycle: payment.billingCycle,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
    },
    simulation: true,
  })
}

// Confirm payment and activate Plus membership
export async function confirmSubscriptionPayment(req, res) {
  const { paymentId } = req.body
  const session = await mongoose.startSession()

  let result
  let receiptSent = false

  try {
    await session.withTransaction(async () => {
      const payment = await Payment.findOne({
        paymentId,
        customer: req.user._id,
      }).session(session)

      if (!payment) {
        throw new HttpError(404, 'Payment not found')
      }

      if (payment.status !== 'pending') {
        throw new HttpError(409, 'Payment has already been processed')
      }

      const customer = await User.findById(
        req.user._id,
      ).session(session)

      if (!customer) {
        throw new HttpError(404, 'Customer not found')
      }

      const verifiedPayment = executeBkashPayment(payment)
      const now = verifiedPayment.paidAt

      // Extend an existing active subscription
      const startDate = hasActivePlus(customer, now)
        ? new Date(customer.subscription.expiresAt)
        : new Date(now)

      const expiresAt = new Date(startDate)

      // Monthly = 30 days, yearly = 365 days
      const durationDays =
        payment.billingCycle === 'monthly' ? 30 : 365

      expiresAt.setTime(
        expiresAt.getTime() + durationDays * 24 * 60 * 60 * 1000,
      )

      payment.status = 'successful'
      payment.transactionId = verifiedPayment.transactionId
      payment.paidAt = now

      await payment.save({ session })

      customer.plan = 'plus'
      customer.subscription = {
        billingCycle: payment.billingCycle,
        startedAt: hasActivePlus(customer, now)
          ? customer.subscription.startedAt
          : now,
        expiresAt,
      }

      await customer.save({ session })

      result = {
        message: 'Payment successful! Plus membership activated.',
        plan: customer.plan,
        subscription: customer.subscription,
        payment: {
          paymentId: payment.paymentId,
          transactionId: payment.transactionId,
          amount: payment.amount,
          currency: payment.currency,
          status: payment.status,
          paidAt: payment.paidAt,
        },
        simulation: true,
      }
    })
  } finally {
    await session.endSession()
  }

  try {
    const customer = await User.findById(req.user._id)

    const payment = await Payment.findOne({
      paymentId,
      customer: req.user._id,
      status: 'successful',
    })

    if (customer && payment && !payment.receiptSent) {
      await sendSubscriptionReceipt({
        customer,
        payment,
        subscription: result.subscription,
      })

      receiptSent = true

      await Payment.updateOne(
        { _id: payment._id },
        {
          $set: {
            receiptSent: true,
            receiptSentAt: new Date(),
          },
        },
      )
    } else {
      receiptSent = Boolean(payment?.receiptSent)
    }
  } catch (error) {
    console.error('Subscription receipt error:', error.message)
  }

  res.json({
    ...result,
    receiptSent,
  })
}

// Cancel a pending subscription payment
export async function cancelSubscriptionPayment(req, res) {
  const { paymentId } = req.body

  const payment = await Payment.findOneAndUpdate(
    {
      paymentId,
      customer: req.user._id,
      status: 'pending',
    },
    {
      $set: { status: 'cancelled' },
    },
    {
      returnDocument: 'after',
    },
  )

  if (!payment) {
    throw new HttpError(409, 'Payment not found or already processed')
  }

  res.json({
    message: 'Payment cancelled successfully',
    paymentId: payment.paymentId,
    status: payment.status,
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
