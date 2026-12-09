import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Card, EmptyState, Field, StatCard } from '../../components/ui'
import { api } from '../../lib/api'

function formatMoney(value) {
  return new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', maximumFractionDigits: 2 }).format(value)
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

const roundMoney = (value) => Math.round(value * 100) / 100

const HISTORY_LABELS = {
  pickup: 'Completed pickup',
  bonus: 'Weekly bonus',
  redeem: 'Converted to voucher',
  adjustment: 'Adjustment',
}

// Same rule as the server (server/src/utils/rewardRules.js), so the form can explain a problem before sending.
function redeemProblem(points, rewards) {
  const { redeemStep, takaPer100Points } = rewards.rules
  if (!Number.isInteger(points) || points < redeemStep || points % redeemStep !== 0) {
    return `Convert points in multiples of ${redeemStep}`
  }
  if (points > rewards.balance) return 'You do not have enough points'
  if (!(takaPer100Points > 0)) return 'Vouchers are not available right now'
  return ''
}

// M3.3: Plus customers earn points for completed pickups and turn them into discount vouchers.
export default function Rewards() {
  const [rewards, setRewards] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [points, setPoints] = useState('100')
  const [redeeming, setRedeeming] = useState(false)
  const [redeemError, setRedeemError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    try {
      setRewards(await api('/api/customer/rewards'))
      setLoadError('')
    } catch (error) {
      setLoadError(error.message)
    }
  }, [])

  useEffect(() => {
    // This async fetch mirrors API data into the mounted view.
    // oxlint-disable-next-line react/set-state-in-effect
    load()
  }, [load])

  async function redeem(event) {
    event.preventDefault()
    setRedeemError('')
    setNotice('')
    const amount = Number(points)
    const problem = redeemProblem(amount, rewards)
    if (problem) {
      setRedeemError(problem)
      return
    }
    setRedeeming(true)
    try {
      const result = await api('/api/customer/rewards/redeem', { method: 'POST', body: { points: amount } })
      setNotice(`Voucher ${result.voucher.code} for ${formatMoney(result.voucher.value)} is ready. Pick it in your cart when you reserve.`)
      await load()
    } catch (error) {
      setRedeemError(error.message)
    } finally {
      setRedeeming(false)
    }
  }

  if (!rewards) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <h1 className="text-display">Rewards</h1>
        {loadError ? <div className="mt-6"><Alert>{loadError}</Alert></div> : <p className="mt-6 text-body text-muted">Loading your rewards…</p>}
      </div>
    )
  }

  const { rules, bonusProgress } = rewards
  const amount = Number(points)
  const previewValue = Number.isInteger(amount) && amount > 0 ? roundMoney((amount / rules.redeemStep) * rules.takaPer100Points) : 0
  const availableVouchers = rewards.vouchers.filter((voucher) => voucher.status === 'available')

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 pb-24">
      <h1 className="text-display">Rewards</h1>
      <p className="mt-2 text-body text-muted">
        Earn {rules.pointsPerPickup} points for every completed pickup, plus {rules.bonusPoints} bonus points when you
        complete {rules.bonusPickups} pickups within {rules.bonusWindowDays} days.
      </p>

      <div className="mt-6 space-y-3">
        {!rewards.eligible && (
          <Alert tone="info">Reward points are part of the Plus plan. Plus customers earn points on every completed pickup.</Alert>
        )}
        <Alert>{loadError}</Alert>
        <Alert tone="success">{notice}</Alert>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <StatCard
          tone="yellow"
          title="Your points:"
          value={rewards.balance}
          stats={[{
            label: 'Worth',
            value: formatMoney(roundMoney((rewards.balance / rules.redeemStep) * rules.takaPer100Points)),
          }]}
        >
          {rules.redeemStep} points = {formatMoney(rules.takaPer100Points)} off
        </StatCard>
        <StatCard
          tone="olive"
          title="Weekly bonus:"
          value={`${bonusProgress.pickups} of ${bonusProgress.needed}`}
          stats={[{ label: 'Bonus', value: `${rules.bonusPoints} points` }]}
        >
          pickups completed toward your next bonus
        </StatCard>
      </div>

      <section className="mt-8 space-y-3" aria-labelledby="redeem-heading">
        <h2 id="redeem-heading" className="text-heading">Convert points to a voucher</h2>
        <Card>
          <form onSubmit={redeem} className="space-y-4" noValidate>
            <Field
              id="points"
              label={`Points to convert (multiples of ${rules.redeemStep})`}
              type="number"
              min={rules.redeemStep}
              step={rules.redeemStep}
              inputMode="numeric"
              value={points}
              onChange={(event) => setPoints(event.target.value)}
              hint={previewValue > 0 ? `This makes a voucher worth ${formatMoney(previewValue)}.` : undefined}
              disabled={!rewards.eligible}
            />
            <Alert>{redeemError}</Alert>
            <Button type="submit" loading={redeeming} disabled={!rewards.eligible || rewards.balance < rules.redeemStep}>
              Convert to voucher
            </Button>
          </form>
        </Card>
      </section>

      <section className="mt-8 space-y-3" aria-labelledby="vouchers-heading">
        <h2 id="vouchers-heading" className="text-heading">Your vouchers</h2>
        {rewards.vouchers.length === 0 ? (
          <EmptyState>Vouchers you create from your points will appear here.</EmptyState>
        ) : (
          <>
            <p className="text-small text-muted">
              {availableVouchers.length} available. A voucher is used on one order and comes back if that order is cancelled or rejected.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rewards.vouchers.map((voucher) => (
                <Card key={voucher.id} className="space-y-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-title">{formatMoney(voucher.value)} off</p>
                    <span className={`inline-flex h-[22px] items-center rounded-sm px-2 text-[11px] font-medium text-ink ring-1 ring-inset ${voucher.status === 'available' ? 'bg-olive ring-olive' : 'bg-surface-sunken ring-line'}`}>
                      {voucher.status === 'available' ? 'Available' : 'Used'}
                    </span>
                  </div>
                  <p className="text-label">{voucher.code}</p>
                  <p className="text-small text-muted">{voucher.points} points · created {formatDate(voucher.createdAt)}</p>
                  {voucher.usedAt && <p className="text-small text-muted">Used {formatDate(voucher.usedAt)}</p>}
                </Card>
              ))}
            </div>
          </>
        )}
      </section>

      <section className="mt-8 space-y-3" aria-labelledby="history-heading">
        <h2 id="history-heading" className="text-heading">Points history</h2>
        {rewards.history.length === 0 ? (
          <EmptyState>Points you earn or convert will be listed here.</EmptyState>
        ) : (
          <ul className="divide-y divide-line rounded-lg bg-surface px-6">
            {rewards.history.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-label">{HISTORY_LABELS[entry.type] || entry.type}</p>
                  <p className="text-small text-muted">{entry.note ? `${entry.note} · ` : ''}{formatDate(entry.createdAt)}</p>
                </div>
                <p className="text-label tabular-nums">{entry.points > 0 ? `+${entry.points}` : entry.points}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
