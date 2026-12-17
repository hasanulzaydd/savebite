import { User } from '../models/User.js'
import { Order } from '../models/Order.js'
import { Voucher } from '../models/Voucher.js'
import { hasActivePlus } from './subscription.js'

// FoodBot support desk: a plain-text summary of the asking customer, read fresh for every question.
// Only this customer's data; no email, phone or other customers.
const STATUS = {
  active: 'reserved, waiting for the shop to confirm',
  confirmed: 'confirmed by the shop',
  completed: 'picked up',
  rejected: 'rejected by the shop',
  noShow: 'missed (no-show)',
  cancelled: 'cancelled',
}

const RECENT_DAYS = 30

function dhaka(date) {
  return new Date(date).toLocaleString('en-GB', {
    timeZone: 'Asia/Dhaka', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
  })
}

function orderLine(order) {
  const shop = order.partner ? `${order.partner.businessName} (${order.partner.area}, ${order.partner.address})` : 'a shop that has left SaveBite'
  const items = order.items?.length
    ? order.items.map((item) => `${item.listing?.itemName ?? 'a removed item'} × ${item.quantity}`)
    : [`${order.listing?.itemName ?? 'a removed item'} × ${order.quantity}`]
  const parts = [
    shop, items.join(', '), `pickup ${dhaka(order.pickupAt)}`, STATUS[order.status] ?? order.status,
    `total ৳${order.totalPrice ?? order.unitPrice * order.quantity}`,
  ]
  // The code only matters while the food is still to be collected.
  if (['active', 'confirmed'].includes(order.status)) parts.push(`pickup code ${order.pickupCode}`)
  if (order.totalSavings) parts.push(`saved ৳${order.totalSavings}`)
  if (order.rating) parts.push(`rated ${order.rating}/5`)
  if (order.cancelledByAdmin) parts.push('cancelled because the account was blocked')
  return '- ' + parts.join('; ')
}

export async function buildCustomerContext(userId, now = new Date()) {
  const since = new Date(now.getTime() - RECENT_DAYS * 86400000)
  const [user, vouchers, orders] = await Promise.all([
    User.findById(userId).select('name plan subscription rewardPoints emailRemindersEnabled'),
    Voucher.find({ customer: userId, status: 'available' }).sort({ createdAt: 1 }),
    Order.find({ customer: userId, $or: [{ pickupAt: { $gte: since } }, { createdAt: { $gte: since } }] })
      .sort({ pickupAt: 1 })
      .populate('partner', 'businessName area address')
      .populate('listing', 'itemName')
      .populate('items.listing', 'itemName'),
  ])

  const plus = hasActivePlus(user)
  const plan = plus
    ? `Plus (${user.subscription?.billingCycle ?? 'active'}), ends ${dhaka(user.subscription.expiresAt)}`
    : 'Free'
  // Still to collect means active or confirmed, even once the 30-minute slot has started.
  const toCollect = orders.filter((order) => ['active', 'confirmed'].includes(order.status))
  const recent = orders.filter((order) => !toCollect.includes(order)).reverse()

  return [
    'About the customer you are talking to (live from SaveBite, private to them):',
    `Now in Dhaka: ${dhaka(now)}`,
    `Customer: ${user.name.split(' ')[0]}`,
    `Plan: ${plan}`,
    `Reward points: ${user.rewardPoints ?? 0}`,
    `Vouchers: ${vouchers.length ? vouchers.map((v) => `${v.code} (৳${v.amount} off)`).join(', ') : 'none'}`,
    `Email reminders: ${user.emailRemindersEnabled === false ? 'off' : 'on'}`,
    ...(orders.length ? [
      'Pickups still to collect:', ...(toCollect.length ? toCollect.map(orderLine) : ['- none']),
      `Recent orders (last ${RECENT_DAYS} days):`, ...(recent.length ? recent.map(orderLine) : ['- none']),
    ] : [`No orders in the last ${RECENT_DAYS} days.`]),
  ].join('\n')
}
