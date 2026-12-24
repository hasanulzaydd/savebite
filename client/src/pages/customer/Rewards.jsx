//Rewards points FE (SK)
//Change displayed text or input behavior
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Card, EmptyState, Field, StatCard } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../lib/api'

function formatMoney(value) {
  return new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', maximumFractionDigits: 2 }).format(value)
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(new Date(value))
}

export default function CustomerRewards() {
  const { user } = useAuth()
  const [rewards, setRewards] = useState(null)
  const [pointsToConvert, setPointsToConvert] = useState('100')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadRewards = useCallback(async () => {
    try {
      setRewards(await api('/api/customer/rewards'))
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // Load reward balance and vouchers for this customer.
    // oxlint-disable-next-line react/set-state-in-effect
    loadRewards()
  }, [loadRewards])

  async function convert(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)
    try {
      const result = await api('/api/customer/rewards/vouchers', {
        method: 'POST', body: { points: Number(pointsToConvert) },
      })
      setNotice(`Voucher ${result.voucher.code} created for ${formatMoney(result.voucher.amount)}.`)
      await loadRewards()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const previewAmount = rewards
    ? Math.round((Number(pointsToConvert || 0) * rewards.takaPer100Points / 100) * 100) / 100
    : 0

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 pb-24">
      <header>
        <h1 className="text-display">Reward points</h1>
        <p className="mt-1 text-body text-muted">Earn points on completed pickups and turn them into vouchers.</p>
      </header>
      <Alert>{error}</Alert>
      <Alert tone="success">{notice}</Alert>
      {loading ? <p className="text-body text-muted">Loading your rewards…</p> : rewards && <>
        <div className="grid gap-3 sm:grid-cols-2">
          <StatCard tone="yellow" title="Points available:">
            <span className="text-display tabular-nums">{rewards.points}</span>
          </StatCard>
          <StatCard tone="olive" title="Current voucher rate:">
            <span className="text-title">100 points = {formatMoney(rewards.takaPer100Points)}</span>
          </StatCard>
        </div>

        {user.plan === 'plus' ? (
          <Card>
            <form onSubmit={convert} className="space-y-4">
              <div>
                <h2 className="text-heading">Convert points:</h2>
                <p className="mt-1 text-small text-muted">Each completed pickup earns 10 points. Three pickups within a rolling seven-day period can earn a 20-point bonus, at most once in that period.</p>
              </div>
              <Field
                id="pointsToConvert"
                label="Points to convert"
                type="number"
                min="1"
                max={rewards.points}
                step="1"
                value={pointsToConvert}
                onChange={(event) => setPointsToConvert(event.target.value)}
                hint={`Voucher value: ${formatMoney(previewAmount)}`}
                required
              />
              <Button type="submit" loading={saving} disabled={Number(pointsToConvert) < 1 || Number(pointsToConvert) > rewards.points}>
                Create voucher
              </Button>
            </form>
          </Card>
        ) : (
          <Alert tone="info">Reward points are available to Plus customers. Your account is on the Free plan.</Alert>
        )}

        <section className="space-y-3">
          <h2 className="text-heading">Your vouchers</h2>
          {rewards.vouchers.length === 0 ? <EmptyState>Vouchers you create will appear here.</EmptyState> : (
            <div className="grid gap-3 sm:grid-cols-2">
              {rewards.vouchers.map((voucher) => (
                <Card key={voucher._id} className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-title">{formatMoney(voucher.amount)} voucher</h3>
                    <span className="rounded-full bg-olive px-3 py-1 text-small capitalize text-ink">{voucher.status}</span>
                  </div>
                  <p className="text-small">Code: <strong>{voucher.code}</strong></p>
                  <p className="text-small text-muted">Created {formatDate(voucher.createdAt)} · {voucher.pointsSpent} points</p>
                  {voucher.status === 'available' && <p className="text-small text-muted">Choose it in your cart. It applies to one shop and pickup time.</p>}
                </Card>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-heading">Points history</h2>
          {rewards.transactions.length === 0 ? <EmptyState>Completed pickup points and conversions will appear here.</EmptyState> : (
            <Card className="divide-y divide-line p-0">
              {rewards.transactions.map((entry) => (
                <div key={entry._id} className="flex flex-wrap justify-between gap-2 px-5 py-4">
                  <span>
                    <span className="block text-label">{entry.note}</span>
                    <span className="text-small text-muted">{formatDate(entry.createdAt)}</span>
                  </span>
                  <span className="text-label tabular-nums">{entry.pointsDelta > 0 ? '+' : ''}{entry.pointsDelta} points</span>
                </div>
              ))}
            </Card>
          )}
        </section>
      </>}
      <p className="text-small text-muted"><Link to="/customer/orders" className="underline underline-offset-2">View your orders</Link></p>
    </div>
  )
}
