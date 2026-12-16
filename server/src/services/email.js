import nodemailer from 'nodemailer'

export async function sendSubscriptionReceipt({
  customer,
  payment,
  subscription,
}) {
  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASS,
    SMTP_FROM,
  } = process.env

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    throw new Error('Email service is not configured')
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  })

  const formatDate = (value) =>
    new Date(value).toLocaleString('en-GB', {
      timeZone: 'Asia/Dhaka',
    })

  const billingCycle =
    payment.billingCycle === 'monthly' ? 'Monthly' : 'Yearly'

  const receipt = `
Hello ${customer.name},

Thank you for subscribing to SaveBite Plus!

Your bKash Sandbox payment was verified. No real money was charged.

SANDBOX PAYMENT RECEIPT
--------------------------------
Membership: SaveBite Plus
Billing cycle: ${billingCycle}
Amount: BDT ${payment.amount.toFixed(2)}
Payment method: bKash Sandbox
Invoice number: ${payment.invoiceNumber}
Transaction ID: ${payment.transactionId}
Verified at (Dhaka time): ${formatDate(payment.paidAt)}
Membership expiry (Dhaka time): ${formatDate(subscription.expiresAt)}
--------------------------------

Your Plus benefits:
- Zero service fees
- 15-minute early access to food listings
- FoodBot access
- Reward points

Thank you for helping reduce food waste!

The SaveBite Team
  `.trim()

  const info = await transporter.sendMail({
    from: SMTP_FROM || SMTP_USER,
    to: customer.email,
    subject: 'SaveBite Plus - bKash Sandbox Receipt',
    text: receipt,
  })

  if (!info.accepted?.length) {
    throw new Error('Receipt email was not accepted')
  }

  return info
}