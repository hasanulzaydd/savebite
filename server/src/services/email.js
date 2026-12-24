//Email-bell BE (SK)

import { EmailMessage } from '../models/EmailMessage.js'
import { Order } from '../models/Order.js'
import { sendMail } from './mailer.js'
import { createNotification } from './notifications.js'
import { orderItemNames, orderWindowEnd } from '../utils/orderWindow.js'

// Colours are the Pastel Clinic tokens (design-system/tokens.json) as inline hex, because
// email clients cannot read Tailwind classes.
const INK = '#121212'
const MUTED = '#605c55'
const CANVAS = '#f8f3e6'
const SURFACE = '#fdfaf2'
const SUNKEN = '#ece6d6'

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character])
}

const formatDate = (value) => new Date(value).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })
const formatPickup = (value) => new Date(value).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' })

// rows: [{ label, value, code? }]. `code` shows the value large and spaced, for pickup codes.
function renderEmail({ name, heading, intro, rows = [], outro }) {
  const rowHtml = rows.map((row) => `<p style="margin:0 0 10px"><strong>${escapeHtml(row.label)}:</strong> ${row.code
    ? `<span style="font-size:20px;letter-spacing:3px;font-weight:bold">${escapeHtml(row.value)}</span>`
    : escapeHtml(row.value)}</p>`).join('')
  const details = rows.length ? `<div style="background:${SUNKEN};border-radius:12px;padding:18px;margin:22px 0">${rowHtml}</div>` : ''
  return `<div style="background:${CANVAS};padding:32px 16px;font-family:Arial,sans-serif;color:${INK}"><div style="max-width:560px;margin:auto;background:${SURFACE};border-radius:16px;overflow:hidden"><div style="background:${INK};color:#f6f1e6;padding:22px 28px;font-size:22px;font-weight:bold">SaveBite</div><div style="padding:28px"><p style="color:${MUTED}">Hello ${escapeHtml(name)},</p><h1 style="font-size:22px">${escapeHtml(heading)}</h1><p>${escapeHtml(intro)}</p>${details}${outro ? `<p>${escapeHtml(outro)}</p>` : ''}<p style="color:${MUTED};font-size:13px;margin-top:28px">The SaveBite Team</p></div></div></div>`
}

function renderText({ name, intro, rows = [], outro }) {
  const lines = [`Hello ${name},`, '', intro]
  if (rows.length) lines.push('', ...rows.map((row) => `${row.label}: ${row.value}`))
  if (outro) lines.push('', outro)
  lines.push('', 'The SaveBite Team')
  return lines.join('\n')
}

function compose({ subject, ...content }) {
  return { subject, text: renderText(content), html: renderEmail(content) }
}

export function buildReservationConfirmationEmail({ customer, order, shopName, itemNames, windowEnd }) {
  return compose({
    subject: 'Your SaveBite reservation and pickup code',
    name: customer.name,
    heading: 'Your reservation is placed',
    intro: 'The shop has your request and will confirm it. Show the pickup code below when you collect your food.',
    rows: [
      { label: 'Items', value: itemNames },
      { label: 'Shop', value: shopName },
      { label: 'Pickup time', value: formatPickup(order.pickupAt) },
      ...(windowEnd ? [{ label: 'Pickup window closes', value: formatPickup(windowEnd) }] : []),
      { label: 'Total to pay at pickup', value: `BDT ${Number(order.totalPrice ?? order.quantity * order.unitPrice).toFixed(2)}` },
      { label: 'Pickup code', value: order.pickupCode, code: true },
    ],
    outro: 'You can cancel up to one hour before the pickup window starts from your order history.',
  })
}

export function buildPartnerNewReservationEmail({ ownerName, customerName, order, itemNames }) {
  return compose({
    subject: 'New SaveBite reservation awaiting your confirmation',
    name: ownerName,
    heading: 'You have a new reservation',
    intro: 'A customer reserved food from your shop. Confirm it from your orders page. The customer will give you the 6-digit pickup code at handover.',
    rows: [
      { label: 'Customer', value: customerName },
      { label: 'Items', value: itemNames },
      { label: 'Pickup time', value: formatPickup(order.pickupAt) },
      { label: 'Order total', value: `BDT ${Number(order.totalPrice ?? order.quantity * order.unitPrice).toFixed(2)}` },
    ],
  })
}

// by: 'customer' (the customer cancelled), 'partner' (the shop could not fulfil the order) or
// 'admin' (the customer's account was blocked).
// audience: who receives this email.
export function buildCancellationEmail({ recipientName, audience, by, order, shopName, customerName, itemNames }) {
  const rows = [
    { label: 'Items', value: itemNames },
    audience === 'customer' ? { label: 'Shop', value: shopName } : { label: 'Customer', value: customerName },
    { label: 'Pickup time', value: formatPickup(order.pickupAt) },
  ]
  if (audience === 'customer' && by === 'customer') {
    return compose({
      subject: 'Your SaveBite reservation was cancelled',
      name: recipientName,
      heading: 'Reservation cancelled',
      intro: 'You cancelled this reservation. The food went back to the shop and any voucher you used has been returned.',
      rows,
    })
  }
  if (by === 'admin') {
    return compose({
      subject: audience === 'customer' ? 'Your SaveBite reservation was cancelled' : 'A SaveBite reservation was cancelled',
      name: recipientName,
      heading: 'Reservation cancelled',
      intro: audience === 'customer'
        ? 'This reservation was cancelled because your account was blocked by an administrator. Any voucher you used has been returned.'
        : 'The customer\'s account was blocked, so this reservation was cancelled. The food is back in your listing and the pickup place is free again.',
      rows,
    })
  }
  if (audience === 'customer') {
    return compose({
      subject: 'The shop could not fulfil your SaveBite reservation',
      name: recipientName,
      heading: 'Reservation cancelled by the shop',
      intro: 'The shop could not fulfil this reservation, so it was cancelled. Any voucher you used has been returned.',
      rows,
    })
  }
  return compose({
    subject: 'A SaveBite reservation was cancelled',
    name: recipientName,
    heading: 'Reservation cancelled',
    intro: 'The customer cancelled this reservation. The food is back in your listing and the pickup place is free again.',
    rows,
  })
}

export function buildPartnerApplicationResultEmail({ ownerName, businessName, approved, reason }) {
  if (approved) {
    return compose({
      subject: 'Your SaveBite partner application was approved',
      name: ownerName,
      heading: 'Your application is approved',
      intro: `${businessName} is now a verified SaveBite partner. You can post surplus food listings from your dashboard.`,
    })
  }
  return compose({
    subject: 'Your SaveBite partner application was not approved',
    name: ownerName,
    heading: 'Your application was not approved',
    intro: `We could not approve ${businessName} this time.`,
    rows: reason ? [{ label: 'Reason', value: reason }] : [],
    outro: 'You can fix your details from your dashboard and send the application back for review.',
  })
}

export function buildSubscriptionReceiptEmail({ customer, payment, subscription }) {
  const billingCycle = payment.billingCycle === 'monthly' ? 'Monthly' : 'Yearly'
  const text = `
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
  const html = renderEmail({
    name: customer.name,
    heading: 'Your SaveBite Plus receipt',
    intro: 'Thank you for subscribing to SaveBite Plus! Your bKash Sandbox payment was verified. No real money was charged.',
    rows: [
      { label: 'Billing cycle', value: billingCycle },
      { label: 'Amount', value: `BDT ${payment.amount.toFixed(2)}` },
      { label: 'Invoice number', value: payment.invoiceNumber },
      { label: 'Transaction ID', value: payment.transactionId },
      { label: 'Verified at (Dhaka time)', value: formatDate(payment.paidAt) },
      { label: 'Membership expiry (Dhaka time)', value: formatDate(subscription.expiresAt) },
    ],
    outro: 'Your Plus benefits: zero service fees, 15-minute early access to listings, FoodBot and reward points.',
  })
  return { subject: 'SaveBite Plus - bKash Sandbox Receipt', text, html }
}

// Sends the message with the configured provider and saves a copy in the recipient's
// email inbox. Throws if sending fails; callers that must not fail wrap it.
async function deliver({ userId, orderId, kind, to, message }) {
  const { delivery, from } = await sendMail({ to, ...message })
  await EmailMessage.create({ user: userId, order: orderId, kind, from, to, ...message, delivery })
  return delivery
}

export async function sendSubscriptionReceipt({ customer, payment, subscription }) {
  const message = buildSubscriptionReceiptEmail({ customer, payment, subscription })
  const { delivery, from } = await sendMail({ to: customer.email, ...message })
  // A sent receipt is already in the customer's real mailbox; a simulated one is only
  // visible if it is saved in the SaveBite inbox.
  if (delivery === 'simulated') {
    await EmailMessage.create({ user: customer._id, kind: 'subscription-receipt', from, to: customer.email, ...message, delivery })
  }
  return { delivery }
}

const logFailure = (what, error) => console.error(`Could not send ${what} email:`, error.message)

function loadOrders(filter) {
  return Order.find(filter)
    .populate('customer', 'name email')
    .populate({ path: 'partner', select: 'businessName user', populate: { path: 'user', select: 'name email' } })
    .populate('items.listing', 'itemName pickupEnd')
    .populate('listing', 'itemName pickupEnd')
}
//Change recipient, email content, or when those emails are triggered
// Reservation confirmation with the pickup code to the customer, new-reservation alert to the
// partner. Never throws: a failed email must not undo a reservation that already succeeded.
export async function emailReservationPlaced(orderIds) {
  try {
    const orders = await loadOrders({ _id: { $in: orderIds } })
    for (const order of orders) {
      const itemNames = orderItemNames(order)
      const shopName = order.partner?.businessName || 'SaveBite partner'
      const owner = order.partner?.user
      if (order.customer?.email) {
        const message = buildReservationConfirmationEmail({ customer: order.customer, order, shopName, itemNames, windowEnd: orderWindowEnd(order) })
        await deliver({ userId: order.customer._id, orderId: order._id, kind: 'reservation-confirmation', to: order.customer.email, message })
          .catch((error) => logFailure('reservation confirmation', error))
      }
      if (owner?._id) {
        await createNotification({
          userId: owner._id, title: 'New reservation',
          message: `${order.customer?.name || 'A customer'} reserved ${itemNames} for ${formatPickup(order.pickupAt)}. Confirm it from your orders.`,
          href: '/partner/orders',
        }).catch((error) => logFailure('new-reservation bell', error))
      }
      if (owner?.email) {
        const message = buildPartnerNewReservationEmail({ ownerName: owner.name, customerName: order.customer?.name || 'A customer', order, itemNames })
        await deliver({ userId: owner._id, orderId: order._id, kind: 'partner-new-reservation', to: owner.email, message })
          .catch((error) => logFailure('new-reservation alert', error))
      }
    }
  } catch (error) {
    logFailure('reservation', error)
  }
}

// by: 'customer' or 'admin' (blocked account) emails and notifies the customer and the shop;
// 'partner' (the shop rejected the order) emails the customer only. Never throws.
export async function emailOrderCancelled(orderId, by) {
  try {
    const [order] = await loadOrders({ _id: orderId })
    if (!order) return
    const itemNames = orderItemNames(order)
    const shopName = order.partner?.businessName || 'SaveBite partner'
    const customerName = order.customer?.name || 'A customer'
    const owner = order.partner?.user
    if (order.customer?.email) {
      const message = buildCancellationEmail({ recipientName: order.customer.name, audience: 'customer', by, order, shopName, customerName, itemNames })
      await deliver({ userId: order.customer._id, orderId: order._id, kind: 'cancellation-customer', to: order.customer.email, message })
        .catch((error) => logFailure('cancellation notice', error))
    }
    if (by !== 'partner' && owner?._id) {
      await createNotification({
        userId: owner._id, title: 'Reservation cancelled',
        message: `${customerName} cancelled ${itemNames} for ${formatPickup(order.pickupAt)}. The food is back in your listing.`,
        href: '/partner/orders',
      }).catch((error) => logFailure('cancellation bell', error))
    }
    if (by !== 'partner' && owner?.email) {
      const message = buildCancellationEmail({ recipientName: owner.name, audience: 'partner', by, order, shopName, customerName, itemNames })
      await deliver({ userId: owner._id, orderId: order._id, kind: 'cancellation-partner', to: owner.email, message })
        .catch((error) => logFailure('cancellation notice', error))
    }
  } catch (error) {
    logFailure('cancellation', error)
  }
}

// `partner.user` must be populated with name and email. Never throws.
export async function emailPartnerApplicationResult(partner) {
  try {
    const owner = partner.user
    if (!owner) return
    const approved = partner.approvalStatus === 'approved'
    await createNotification({
      userId: owner._id, title: approved ? 'Application approved' : 'Application not approved',
      message: approved ? `${partner.businessName} is approved. You can now post listings.` : `${partner.businessName} was not approved${partner.rejectionReason ? `: ${partner.rejectionReason}` : '.'}`,
      href: '/partner',
    }).catch((error) => logFailure('application result bell', error))
    if (!owner.email) return
    const message = buildPartnerApplicationResultEmail({
      ownerName: owner.name,
      businessName: partner.businessName,
      approved: partner.approvalStatus === 'approved',
      reason: partner.rejectionReason,
    })
    await deliver({ userId: owner._id, kind: 'partner-application-result', to: owner.email, message })
  } catch (error) {
    logFailure('partner application result', error)
  }
}
