import { useEffect, useState } from 'react'
import { Alert, Button, Card, Chip, EmptyState, Field, StatCard } from '../../components/ui'
import BusinessPerformance from '../../components/BusinessPerformance'
import CustomerImpact from '../../components/CustomerImpact'
import ExpenseManager from '../../components/ExpenseManager'
import FinancialTrend from '../../components/FinancialTrend'
import { api } from '../../lib/api'

const money = new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT' })
const sections = { platform: 'Platform', customers: 'Customers', partners: 'Businesses' }
const base = '/api/admin/analytics'

function currentMonth() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Dhaka' }).format(new Date()).slice(0, 7)
}

// Each report is keyed by its URL so switching dates or accounts clears old results.
function Report({ url, children }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    api(url)
      .then(result => { if (active) setData(result) })
      .catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [url, attempt])

  if (error) return (
    <div className="space-y-3">
      <Alert>{error}</Alert>
      <Button variant="secondary" onClick={() => { setError(''); setAttempt(value => value + 1) }}>Try again</Button>
    </div>
  )
  if (!data) return <p role="status">Loading analytics…</p>
  return children(data)
}

function PlatformOverview({ data }) {
  return (
    <div className="space-y-5">
      <Alert tone="info">
        Subscription payments are sandbox tests. Platform revenue and profit include these test amounts.
        Website sales include completed orders after refunds and are shown separately.
      </Alert>
      <div className="grid gap-4 [overflow-wrap:anywhere] sm:grid-cols-2 xl:grid-cols-3">
        <StatCard tone="blue" title="Website orders" value={data.totalOrders}
          stats={[
            { label: 'Completed', value: data.completedOrders },
            { label: 'Cancelled', value: data.cancelledOrders },
          ]} />
        <StatCard tone="olive" title="Website sales" value={money.format(data.websiteSales)}
          stats={[{ label: 'Repaid refunds', value: money.format(data.refunds) }]} />
        <StatCard tone="yellow" title="Outstanding refunds" value={money.format(data.outstandingRefunds)}>
          Approved customer repayments still due at the end of the period.
        </StatCard>
        <StatCard tone="blue" title="Platform revenue" value={money.format(data.platformRevenue)}
          stats={[
            { label: 'Net service fees', value: money.format(data.serviceFeeRevenue) },
            { label: 'Sandbox subscriptions', value: money.format(data.subscriptionRevenue) },
          ]} />
        <StatCard tone="pink" title="Operating expenses" value={money.format(data.operatingExpenses)}>
          Active platform expense records only.
        </StatCard>
        <StatCard tone={data.platformProfit < 0 ? 'pink' : 'olive'} title="Platform profit" value={money.format(data.platformProfit)}>
          Platform revenue minus recorded operating expenses.
        </StatCard>
      </div>
      <Card><FinancialTrend trend={data.trend} period={data.period} platform /></Card>
    </div>
  )
}

function FinancialReport({ period, date, businessId }) {
  const [revision, setRevision] = useState(0)
  const endpoint = businessId ? base + '/partners/' + businessId : base
  const url = endpoint + '?' + new URLSearchParams({ period, date })
  return (
    <div className="space-y-5">
      <Report key={url + ':' + revision} url={url}>
        {({ analytics }) => businessId ? (
          <Card>
            <h2 className="text-heading">{analytics.business.businessName}</h2>
            <BusinessPerformance analytics={analytics} />
          </Card>
        ) : <PlatformOverview data={analytics} />}
      </Report>
      <ExpenseManager key={url} period={period} date={date} scope={businessId ? 'partner' : 'platform'}
        businessId={businessId} onChanged={() => setRevision(value => value + 1)} />
    </div>
  )
}

function Directory({ section, period, date }) {
  const [id, setId] = useState('')
  const customers = section === 'customers'
  const url = base + '/' + section
  return (
    <Report key={url} url={url}>
      {result => result[section].length === 0 ? (
        <EmptyState>No {customers ? 'customers' : 'businesses'} registered yet.</EmptyState>
      ) : (
        <div className="space-y-5">
          <Card>
            <Field id="analytics-account" as="select" label={customers ? 'Customer' : 'Business'}
              value={id} onChange={event => setId(event.target.value)}>
              <option value="">{customers ? 'Choose a customer' : 'Choose a business'}</option>
              {result[section].map(row => (
                <option key={row._id} value={row._id}>
                  {customers ? row.name : [row.businessName, row.area].filter(Boolean).join(' · ')}
                  {' · #'}{row._id.slice(-6)}
                </option>
              ))}
            </Field>
          </Card>
          {id && (customers ? (
            <Report key={id} url={url + '/' + id}>
              {({ analytics }) => (
                <div className="space-y-4">
                  <h2 className="text-heading">{analytics.name} · Lifetime impact</h2>
                  <CustomerImpact impact={analytics} admin />
                </div>
              )}
            </Report>
          ) : <FinancialReport period={period} date={date} businessId={id} />)}
        </div>
      )}
    </Report>
  )
}

export default function BusinessAnalytics() {
  const [section, setSection] = useState('platform')
  const [period, setPeriod] = useState('month')
  const [month, setMonth] = useState(currentMonth)
  const [year, setYear] = useState(() => month.slice(0, 4))
  const monthly = period === 'month'
  const date = monthly ? month : year
  const valid = (monthly ? /^\d{4}-(0[1-9]|1[0-2])$/.test(date) : /^\d{4}$/.test(date))
    && Number(date.slice(0, 4)) >= 2000 && Number(date.slice(0, 4)) <= 2100

  function changePeriod(next) {
    if (next === period) return
    if (valid && monthly) setYear(month.slice(0, 4))
    if (valid && !monthly) setMonth(year + (month.slice(4) || '-01'))
    setPeriod(next)
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-10 pb-24">
      <header className="space-y-3">
        <h1 className="text-display">Business analytics</h1>
        <div role="group" aria-label="Report type" className="flex flex-wrap gap-2">
          {Object.entries(sections).map(([key, label]) => (
            <Button key={key} variant={section === key ? 'primary' : 'secondary'}
              aria-pressed={section === key} onClick={() => setSection(key)}>{label}</Button>
          ))}
        </div>
      </header>
      {section !== 'customers' && (
        <div className="flex flex-wrap items-center gap-4">
          <Field id="admin-period" label={monthly ? 'Report month' : 'Report year'}
            type={monthly ? 'month' : 'number'} min={monthly ? '2000-01' : '2000'} max={monthly ? '2100-12' : '2100'}
            value={date} onChange={event => (monthly ? setMonth : setYear)(event.target.value)} />
          <div className="flex gap-2" role="group" aria-label="Reporting period">
            <Chip active={monthly} aria-pressed={monthly} onClick={() => changePeriod('month')}>Month</Chip>
            <Chip active={!monthly} aria-pressed={!monthly} onClick={() => changePeriod('year')}>Year</Chip>
          </div>
          <span className="text-small text-muted">Bangladesh time · BDT</span>
        </div>
      )}
      {section !== 'customers' && !valid ? (
        <Alert tone="info">Choose a reporting period between 2000 and 2100.</Alert>
      ) : section === 'platform' ? (
        <FinancialReport period={period} date={date} />
      ) : (
        <Directory key={section} section={section} period={period} date={date} />
      )}
    </div>
  )
}
