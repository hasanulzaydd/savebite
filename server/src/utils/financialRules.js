import { calculateOrderSavings } from './orderSavings.js'

// API and existing order amounts are BDT. All calculations below use integer paisa.
export function hasPaisaPrecision(amount) {
  if (!Number.isFinite(amount)) return false
  const paisa = Math.round(amount * 100)
  return Number.isSafeInteger(paisa) && paisa / 100 === amount
}

export function toPaisa(amount) {
  if (!hasPaisaPrecision(amount)) {
    throw new RangeError('Expected a BDT amount with at most two decimal places')
  }
  return Math.round(amount * 100)
}

export function toBDT(paisa) {
  if (!Number.isSafeInteger(paisa)) throw new RangeError('Invalid paisa amount')
  return paisa / 100
}

// Older records may contain fractions of a paisa. Round decimal half-ties up
// for reporting only. Decimal formatting avoids the 1.005 * 100 precision trap.
const legacyAmount = new Intl.NumberFormat('en-US', {
  useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2,
})

function storedPaisa(amount) {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError('Invalid stored amount')
  if (hasPaisaPrecision(amount)) return toPaisa(amount)
  const paisa = Number(legacyAmount.format(amount).replace('.', ''))
  if (!Number.isSafeInteger(paisa)) throw new RangeError('Stored amount exceeds safe precision')
  return paisa
}

// Older orders may have a subtotal or item prices but no saved final total.
function orderTotal(order, fee, voucher) {
  if (order.totalPrice != null) return storedPaisa(order.totalPrice)
  const items = order.items?.length ? order.items : [order]
  const food = order.subtotalPrice != null
    ? storedPaisa(order.subtotalPrice)
    : items.reduce((sum, item) => sum + storedPaisa(item.unitPrice) * item.quantity, 0)
  return food - voucher + storedPaisa(order.packagingFee ?? 0) + fee
}

// Keep each sale and its repayment on separate dates for monthly reporting.
// The caller joins the single quality report by order ID.
export function orderFinancials(order, report) {
  if (order.status !== 'completed') return null
  if (!order.completedAt) throw new RangeError('Missing pickup completion time')
  const rawFee = order.serviceFee ?? 0
  const roundedFee = storedPaisa(rawFee)
  const voucher = storedPaisa(order.voucherDiscount ?? 0)
  const paid = orderTotal(order, roundedFee, voucher)

  // A fully discounted order can consist of just the fee. Older checkout
  // rounding sometimes saved one paisa less on an exact decimal half-tie.
  const legacyTie = !hasPaisaPrecision(rawFee) && roundedFee === paid + 1 &&
    Math.round(rawFee * 100) === paid
  const serviceFee = legacyTie ? paid : roundedFee
  if (!Number.isSafeInteger(paid) || paid < serviceFee) throw new RangeError('Invalid order total')

  // Preserve the recorded amount paid, even when an old fee needed rounding.
  const partnerSales = paid - serviceFee
  const sale = { date: order.completedAt, paid, partnerSales, serviceFee }
  const approved = report?.refundStatus === 'approved'
  const completed = report?.refundStatus === 'completed'
  if (approved || completed) {
    if (report.status !== 'upheld' || report.decision !== 'refund' ||
        toPaisa(report.refundAmount) !== paid || paid === 0) {
      throw new RangeError('Refund does not match the completed order')
    }
    if (completed && !report.refundedAt) throw new RangeError('Missing repayment date')
  }

  // Refund amounts are positive. Subtract each component once in its own period.
  const refund = completed ? { ...sale, date: report.refundedAt } : null
  const discounts = order.totalSavings ?? calculateOrderSavings(order.items ?? [])
  return {
    sale,
    refund,
    outstandingRefund: approved ? paid : 0,
    customerSpending: completed ? 0 : paid,
    moneySaved: completed ? 0 : storedPaisa(discounts) + voucher,
    mealsRescued: completed ? 0 : order.quantity,
  }
}

// Both inputs and results are in paisa. Negative profits represent genuine losses.
export function periodFinancials({
  grossPartnerSales, partnerRefunds, grossServiceFees, serviceFeeRefunds,
  subscriptionRevenue, businessExpenses, operatingExpenses,
}) {
  const amounts = [grossPartnerSales, partnerRefunds, grossServiceFees, serviceFeeRefunds,
    subscriptionRevenue, businessExpenses, operatingExpenses]
  if (amounts.some(value => !Number.isSafeInteger(value) || value < 0)) {
    throw new RangeError('Expected non-negative totals in paisa')
  }
  const partnerSales = grossPartnerSales - partnerRefunds
  const serviceFees = grossServiceFees - serviceFeeRefunds
  const platformRevenue = serviceFees + subscriptionRevenue
  const totals = {
    partnerSales,
    serviceFees,
    websiteSales: partnerSales + serviceFees,
    partnerProfit: partnerSales - businessExpenses,
    platformRevenue,
    platformProfit: platformRevenue - operatingExpenses,
  }
  if (!Object.values(totals).every(Number.isSafeInteger)) throw new RangeError('Totals exceed safe precision')
  return totals
}
