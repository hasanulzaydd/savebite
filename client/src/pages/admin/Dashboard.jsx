import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'
import { Alert, Button, Card, Field, StatCard } from '../../components/ui'
import { linkClass } from '../../components/buttonClass'
import { formatDate } from '../../lib/format'
import Spinner from '../../components/Spinner'

const SETTINGS = [
  { key: 'minDiscountPercent', label: 'Minimum discount (%)', hint: 'Listings with a smaller discount are rejected.', step: 1 },
  { key: 'maxQuantityPerOrder', label: 'Quantity limit per item', hint: 'Most units of one item a customer can reserve at a time.', step: 1 },
  { key: 'serviceFeeFree', label: 'Service fee for Free users (৳)', hint: 'Added to each order by a Free user.', step: 'any' },
  { key: 'plusPriceMonthly', label: 'Plus price, monthly (৳)', step: 'any' },
  { key: 'plusPriceYearly', label: 'Plus price, yearly (৳)', step: 'any' },
  { key: 'co2PerMealKg', label: 'CO₂ emission factor (kg per meal)', hint: 'CO₂ saved for each rescued meal.', step: 'any' },
  { key: 'rewardTakaPer100Points', label: 'Reward point rate (৳ per 100 points)', hint: 'Voucher value of 100 reward points.', step: 'any' },
  { key: 'fraudNoShowLimit', label: 'No-show limit (30 days)', hint: 'A customer with this many no-shows is flagged for review.', step: 1 },
  { key: 'fraudCancellationLimit', label: 'Cancellation limit (30 days)', hint: 'A customer with this many cancellations is flagged for review.', step: 1 },
]

function toForm(settings) {
  return Object.fromEntries(SETTINGS.map(({ key }) => [key, String(settings[key])]))
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [settings, setSettings] = useState(null)
  const [form, setForm] = useState(null)
  const [fields, setFields] = useState({})
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([api('/api/admin/stats'), api('/api/admin/settings')])
      .then(([s, { settings }]) => {
        setStats(s)
        setSettings(settings)
        setForm(toForm(settings))
      })
      .catch((err) => setError(err.message))
  }, [])

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setFields({})
    setSaved(false)
    try {
      const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim() === '' ? null : Number(v)]))
      const d = await api('/api/admin/settings', { method: 'PUT', body })
      setSettings(d.settings)
      setForm(toForm(d.settings))
      setSaved(true)
    } catch (err) {
      setError(err.message)
      setFields(err.fields || {})
    } finally {
      setBusy(false)
    }
  }

  if (!stats || !form) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        {error ? <Alert>{error}</Alert> : <Spinner full />}
      </div>
    )
  }

  const { users, partners, orders } = stats

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-heading">Admin control panel</h1>
      <p className="mt-1 text-body text-muted">Platform totals and the parameters that apply to new listings, orders and payments.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <StatCard
          tone="yellow"
          title="Users:"
          value={users.total}
          stats={[
            { label: 'Customers', value: users.byRole.customer },
            { label: 'Partners', value: users.byRole.partner },
            { label: 'Admins', value: users.byRole.admin },
          ]}
        >
          {users.blocked} blocked
        </StatCard>
        <StatCard
          tone="olive"
          title="Partners:"
          value={partners.total}
          stats={[
            { label: 'Approved', value: partners.byStatus.approved },
            { label: 'Pending', value: partners.byStatus.pending },
            { label: 'Rejected', value: partners.byStatus.rejected },
          ]}
        >
          <Link to="/admin/applications?status=pending" className={linkClass}>
            {partners.byStatus.pending > 0 ? `Review ${partners.byStatus.pending} pending` : 'Partner applications'}
          </Link>
        </StatCard>
        <StatCard tone="blue" title="Active listings:" value={stats.activeListings}>
          Open listings customers can reserve right now
        </StatCard>
        <StatCard
          tone="pink"
          title="Orders:"
          value={orders.total}
          stats={[
            { label: 'Active', value: orders.byStatus.active },
            { label: 'Confirmed', value: orders.byStatus.confirmed },
            { label: 'Picked up', value: orders.byStatus.completed },
            { label: 'Rejected', value: orders.byStatus.rejected },
            { label: 'No-show', value: orders.byStatus.noShow },
            { label: 'Cancelled', value: orders.byStatus.cancelled },
          ]}
        />
      </div>

      <Card className="mt-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="text-title">Platform settings</h2>
          <p className="text-small text-muted">
            {settings.updatedBy ? `Last changed by ${settings.updatedBy.name}, ${formatDate(settings.updatedAt)}` : 'Default values, not changed yet'}
          </p>
        </div>
        <div className="mt-3">
          <Alert tone="info">Changes apply to new listings, orders and payments only. Existing orders are never altered.</Alert>
        </div>

        <form onSubmit={save} noValidate className="mt-6 space-y-6">
          <div className="grid gap-5 sm:grid-cols-2">
            {SETTINGS.map(({ key, label, hint, step }) => (
              <Field
                key={key}
                id={key}
                label={label}
                hint={hint}
                error={fields[key]}
                type="number"
                inputMode="decimal"
                min="0"
                step={step}
                value={form[key]}
                onChange={(e) => {
                  setForm({ ...form, [key]: e.target.value })
                  setSaved(false)
                }}
              />
            ))}
          </div>
          <Alert>{error}</Alert>
          {saved && <Alert tone="success">Settings saved. New listings, orders and payments will use them.</Alert>}
          <Button type="submit" loading={busy}>
            Save settings
          </Button>
        </form>
      </Card>
    </div>
  )
}
