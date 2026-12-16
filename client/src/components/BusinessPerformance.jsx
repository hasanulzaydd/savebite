import { StatCard } from './ui'
import FinancialTrend from './FinancialTrend'

const money = new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT' })

export default function BusinessPerformance({ analytics, compact = false }) {
  const data = analytics
  return (
    <div className="mt-5 space-y-5 [overflow-wrap:anywhere]">
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard tone="blue" title="Total orders" value={data.totalOrders}
          stats={[
            { label: 'Completed', value: data.completedOrders },
            { label: 'Cancelled', value: data.cancelledOrders },
          ]} />
        <StatCard tone="olive" title="Net sales" value={money.format(data.revenue)}
          stats={[
            { label: 'Gross sales', value: money.format(data.grossSales) },
            { label: 'Refunds', value: money.format(data.refunds) },
          ]} />
        <StatCard tone="yellow" title="Business expenses" value={money.format(data.expenses)}>
          Only active expense records count.
        </StatCard>
        <StatCard tone={data.netProfit < 0 ? 'pink' : 'olive'} title="Net profit" value={money.format(data.netProfit)}>
          Net sales minus recorded expenses.
        </StatCard>
      </div>
      <p className="text-small text-muted">
        Orders count when placed, completed or cancelled. Sales use the pickup completion date and exclude platform fees.
        Refunds reduce sales when repayment is confirmed.
      </p>
      {data.outstandingRefunds > 0 && (
        <p className="rounded-md bg-yellow p-3 text-small">
          Customer refunds awaiting repayment at period end: {money.format(data.outstandingRefunds)} including service fees.
        </p>
      )}
      {data.mealsSold != null && (
        <dl className="grid gap-4 rounded-md bg-surface-sunken p-4 sm:grid-cols-3">
          <div><dt className="text-small text-muted">Meals sold</dt><dd className="text-title">{data.mealsSold}</dd></div>
          <div>
            <dt className="text-small text-muted">Peak pickup hour</dt>
            <dd className="text-title">{data.peakPickupHour || '—'}</dd>
            <dd className="text-small">{data.peakPickupReservations} reservations</dd>
          </div>
          <div>
            <dt className="text-small text-muted">Average rating</dt>
            <dd className="text-title">{data.averageRating == null ? '—' : data.averageRating.toFixed(1) + ' / 5'}</dd>
            <dd className="text-small">{data.ratingCount} reviews</dd>
          </div>
        </dl>
      )}
      {!compact && <FinancialTrend trend={data.trend} period={data.period} />}
    </div>
  )
}
