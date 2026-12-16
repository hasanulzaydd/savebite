import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { Alert, Card, StatCard, StatusBadge, TimePill } from '../../components/ui'
import { ReasonAction } from '../../components/AccountReview'
import { linkClass } from '../../components/buttonClass'
import Spinner from '../../components/Spinner'

const DECISION = { blocked: 'Account blocked', dismissed: 'Flag dismissed' }

export default function FraudDetail() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/api/admin/fraud-flags/${id}`).then(setData).catch((err) => setError(err.message))
  }, [id])

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <BackLink />
        {error ? <div className="mt-4"><Alert>{error}</Alert></div> : <Spinner full />}
      </div>
    )
  }

  const { flag, orders } = data
  const decided = (d) => setData((current) => ({ ...current, flag: d.flag }))

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <BackLink status={flag.status} />
      <div>
        <h1 className="text-heading">{flag.user?.name ?? 'Deleted account'}</h1>
        <p className="mt-1 text-body text-muted">{flag.user?.email} · {flag.user?.phone} · Flagged {formatDate(flag.createdAt)}</p>
      </div>

      <StatCard
        tone="yellow"
        title="Flagged for:"
        value={flag.summary}
        stats={[
          { label: `No-shows, limit ${flag.noShowLimit}`, value: flag.noShowCount },
          { label: `Cancellations, limit ${flag.cancellationLimit}`, value: flag.cancellationCount },
        ]}
      >
        Counted over the last {flag.windowDays} days
      </StatCard>

      <Card>
        <h2 className="text-title">Recent orders:</h2>
        {orders.length === 0 ? <p className="mt-2 text-body text-muted">No orders.</p> : (
          <ul className="mt-4 space-y-2">
            {orders.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-sunken px-3 py-2.5">
                <span className="min-w-0">
                  <span className="block text-label text-ink">{order.shop}</span>
                  <span className="block text-small text-muted">
                    {order.cancelledAt ? `Cancelled ${formatDate(order.cancelledAt)}` : `Pickup ${formatDate(order.pickupAt)}`}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <TimePill tone="pink">{new Date(order.pickupAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</TimePill>
                  <StatusBadge status={order.status} tone="olive" />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="space-y-4">
        <h2 className="text-title">Decision:</h2>
        {flag.status === 'open' ? (
          <>
            <p className="text-body text-muted">Block the account if fraud is confirmed: it can’t log in, reserve or post listings. Dismiss the flag if there’s a fair reason; the reviewed orders won’t count again.</p>
            <div className="flex flex-wrap items-start gap-3">
              <ReasonAction id="block-note" label="Block account" confirmLabel="Block account" variant="danger"
                reasonLabel="Reason for blocking" hint="Their upcoming reservations are cancelled and the food goes back on sale."
                endpoint={`/api/admin/fraud-flags/${flag.id}/block`} onDone={decided} />
              <ReasonAction id="dismiss-note" label="Dismiss flag" confirmLabel="Dismiss flag" variant="secondary"
                reasonLabel="Reason for dismissing" endpoint={`/api/admin/fraud-flags/${flag.id}/dismiss`} onDone={decided} />
            </div>
          </>
        ) : (
          <Alert tone="info">
            {DECISION[flag.status]} by {flag.reviewedBy ?? 'an admin'}, {formatDate(flag.reviewedAt)}: {flag.reviewNote}
            {flag.status === 'blocked' && <> Manage it under <Link to="/admin/fraud?tab=accounts" className={linkClass}>Blocked accounts</Link>.</>}
          </Alert>
        )}
      </Card>
    </div>
  )
}

function BackLink({ status }) {
  return (
    <Link to={`/admin/fraud${status && status !== 'open' ? `?tab=${status}` : ''}`} className={linkClass}>
      ← All flags
    </Link>
  )
}
