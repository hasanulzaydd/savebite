import { Link } from 'react-router-dom'
import { Alert, StatCard } from './ui'
import { linkClass } from './buttonClass'

const money = new Intl.NumberFormat('en-BD', {
  style: 'currency', currency: 'BDT', minimumFractionDigits: 0, maximumFractionDigits: 2,
})
const count = new Intl.NumberFormat('en-BD')

export default function CustomerImpact({ impact, admin = false }) {
  return (
    <>
      {impact.outstandingRefunds > 0 && (
        <Alert tone="warning">
          {money.format(impact.outstandingRefunds)} in approved refunds still awaits manual repayment.
          Spending will update once repayment is confirmed.{' '}
          {!admin && <Link className={linkClass} to="/customer/quality-reports">View quality reports</Link>}
        </Alert>
      )}

      <div className="grid gap-4 [overflow-wrap:anywhere] sm:grid-cols-2 xl:grid-cols-3">
        <StatCard title="Total orders" tone="blue" value={count.format(impact.totalOrders)}>
          Includes all orders, even cancellations.{' '}
          {!admin && <Link className={linkClass} to="/customer/orders">View orders</Link>}
        </StatCard>
        <StatCard title="Total spending" tone="pink" value={money.format(impact.totalSpending)}>
          Completed pickups including fees, minus confirmed refunds.
        </StatCard>
        <StatCard title="Money saved" tone="olive" value={money.format(impact.moneySaved)}>
          Food discounts and vouchers on completed orders, excluding full refunds.
        </StatCard>
        <StatCard title="Meals rescued" tone="olive" value={count.format(impact.mealsRescued)}>
          Items picked up, excluding fully refunded orders.
        </StatCard>
        <StatCard title="CO₂ saved" tone="olive" value={`${count.format(impact.co2SavedKg)} kg`}>
          Estimated from meals rescued, using the CO₂ rate saved with each order.
        </StatCard>
        <StatCard title="Lifetime points earned" tone="yellow" value={count.format(impact.lifetimePointsEarned)}>
          All pickup and weekly bonus points, including points already used.
        </StatCard>
        <StatCard title="Available points" tone="blue" value={count.format(impact.availablePoints)}>
          Current balance after voucher conversions.{' '}
          {!admin && <Link className={linkClass} to="/customer/rewards">View rewards</Link>}
        </StatCard>
      </div>

      {impact.totalOrders === 0 && (
        <Alert tone="info">
          {admin ? "No orders yet." : "You have not placed an order yet."} {!admin && <Link className={linkClass} to="/customer/search">Find food nearby</Link>}
        </Alert>
      )}
    </>
  )
}
