import { useState } from 'react'

const money = new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT' })
const axis = new Intl.NumberFormat('en-BD', { notation: 'compact', maximumSignificantDigits: 3 })
const months = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })

export default function FinancialTrend({ trend, period, platform = false }) {
  const [selected, setSelected] = useState(null)
  const yearly = period === 'year'
  const rows = trend.map(row => ({
    date: row.date,
    label: yearly ? months.format(new Date(row.date + '-01T00:00:00Z')) : row.date.slice(-2),
    sales: platform ? row.platformRevenue : row.revenue,
    expenses: platform ? row.operatingExpenses : row.expenses,
    profit: platform ? row.platformProfit : row.netProfit,
  }))
  const revenueLabel = platform ? 'Platform revenue' : 'Net sales'
  const current = rows.find(row => row.date === selected) || rows.find(row => row.sales || row.expenses) || rows[0]
  if (!current) return null

  const values = rows.flatMap(row => [row.sales, row.expenses, row.profit])
  const high = Math.max(0, ...values)
  const low = Math.min(0, ...values)
  const y = value => 188 - (value - low) * 166 / (high - low || 1)
  const step = 620 / rows.length
  const x = i => 76 + (i + 0.5) * step
  const baseline = y(0)

  return (
    <section className="space-y-3 border-t border-line pt-5">
      <h3 className="text-title">{yearly ? 'Monthly' : 'Daily'} performance · BDT</h3>
      {high === low ? <p className="text-body text-muted">No sales or expenses in this period.</p> : (
        <>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-small">
            <span><span className="mr-2 inline-block size-3 rounded-sm bg-olive-deep" />{revenueLabel}</span>
            <span><span className="mr-2 inline-block size-3 rounded-sm bg-pink-deep" />Expenses</span>
            <span>━ Net profit</span>
          </div>
          <div className="overflow-x-auto">
            <svg viewBox="0 0 710 224" className="w-full min-w-[580px] text-ink" role="img"
              aria-label="Sales, expenses and net profit. Exact amounts are available in the table below.">
              {[high, low].map(value => (
                <g key={value}>
                  <line x1="76" x2="696" y1={y(value)} y2={y(value)} stroke="currentColor" opacity=".18" />
                  <text x="68" y={y(value) + 4} textAnchor="end" fontSize="12" fill="currentColor">{axis.format(value)}</text>
                </g>
              ))}
              <line x1="76" x2="696" y1={baseline} y2={baseline} stroke="currentColor" opacity=".6" />
              {rows.map((row, i) => (
                <g key={row.date}>
                  {row === current && <rect x={x(i) - step / 2} y="12" width={step} height="186" className="fill-blue" opacity=".35" />}
                  {[row.sales, row.expenses].map((value, index) => (
                    <rect key={index} x={x(i) + (index ? 0.03 : -0.36) * step} width={step * 0.33}
                      y={Math.min(baseline, y(value))} height={Math.abs(y(value) - baseline)}
                      className={index ? 'fill-pink-deep' : 'fill-olive-deep'} rx="2" />
                  ))}
                  {(yearly || i % 3 === 0) && <text x={x(i)} y="215" textAnchor="middle" fill="currentColor" fontSize="12">{row.label}</text>}
                </g>
              ))}
              <polyline points={rows.map((row, i) => x(i) + ',' + y(row.profit)).join(' ')}
                stroke="currentColor" strokeWidth="2" fill="none" />
              {rows.map((row, i) => (
                <g key={row.date}>
                  <circle cx={x(i)} cy={y(row.profit)} r="3" fill="currentColor" />
                  <rect x={x(i) - step / 2} width={step} height="224" fill="transparent"
                    onPointerEnter={() => setSelected(row.date)} onPointerDown={() => setSelected(row.date)} />
                </g>
              ))}
            </svg>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-md bg-surface-sunken p-3 text-small tabular-nums">
            <select aria-label={yearly ? 'Inspect month' : 'Inspect day'} value={current.date}
              className="rounded-md bg-surface p-2" onChange={event => setSelected(event.target.value)}>
              {rows.map(row => <option key={row.date} value={row.date}>{row.date}</option>)}
            </select>
            <span>{revenueLabel} {money.format(current.sales)}</span>
            <span>Expenses {money.format(current.expenses)}</span>
            <strong>Profit {money.format(current.profit)}</strong>
          </div>
        </>
      )}
      <details>
        <summary className="cursor-pointer text-label">View performance table</summary>
        <div className="overflow-x-auto">
          <table className="mt-3 w-full whitespace-nowrap text-right text-small tabular-nums">
            <thead><tr><th className="text-left">Date</th><th>{revenueLabel}</th><th>Expenses</th><th>Net profit</th></tr></thead>
            <tbody>{rows.map(row => (
              <tr key={row.date} className="border-t border-line">
                <th className="py-2 text-left">{row.date}</th>
                {[row.sales, row.expenses, row.profit].map((value, i) => <td key={i} className="pl-4">{money.format(value)}</td>)}
              </tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </section>
  )
}
