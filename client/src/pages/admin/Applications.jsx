import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { Alert, Chip, EmptyState, ListRow, StatusBadge } from '../../components/ui'
import { formatDate } from '../../lib/format'
import Spinner from '../../components/Spinner'

const TABS = ['pending', 'approved', 'rejected']

export default function Applications() {
  const [params, setParams] = useSearchParams()
  const status = TABS.includes(params.get('status')) ? params.get('status') : 'pending'
  // `loadedFor` remembers which tab the data belongs to, so switching tabs shows the spinner
  const [result, setResult] = useState({ loadedFor: null, applications: [], counts: {}, error: '' })
  const loading = result.loadedFor !== status
  const data = result
  const error = loading ? '' : result.error

  useEffect(() => {
    let active = true
    api(`/api/admin/partners?status=${status}`)
      .then((d) => active && setResult((r) => ({ ...d, loadedFor: status, error: '', counts: d.counts ?? r.counts })))
      .catch((err) => active && setResult((r) => ({ ...r, applications: [], loadedFor: status, error: err.message })))
    return () => {
      active = false
    }
  }, [status])

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-heading">Partner applications</h1>
      <p className="mt-1 text-body text-muted">Check each business and its trade licence, then approve or reject it. Only approved partners can post listings.</p>

      <div role="tablist" aria-label="Application status" className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Chip key={t} role="tab" aria-selected={t === status} active={t === status} onClick={() => setParams({ status: t })} className="capitalize">
            {t} {data.counts[t] ?? 0}
          </Chip>
        ))}
      </div>

      <div className="mt-6 space-y-2">
        <Alert>{error}</Alert>
        {loading ? (
          <Spinner full />
        ) : data.applications.length === 0 ? (
          <EmptyState>No {status} applications.</EmptyState>
        ) : (
          <ul className="space-y-2">
            {data.applications.map((a) => (
              <li key={a.id}>
                <ListRow
                  to={`/admin/applications/${a.id}`}
                  icon="store"
                  tone="olive"
                  title={
                    <span className="flex items-center gap-2">
                      <span className="truncate">{a.businessName}</span>
                      <StatusBadge status={a.approvalStatus} />
                    </span>
                  }
                  subtitle={
                    <>
                      <span className="capitalize">{a.businessType}</span> · {a.area} · Licence {a.tradeLicenseNumber}
                      <br />
                      {a.owner?.name} · {a.owner?.email}
                    </>
                  }
                  aside={
                    <>
                      <span className="block">Submitted {formatDate(a.submittedAt)}</span>
                      {a.reviewedAt && <span className="block">Reviewed {formatDate(a.reviewedAt)}</span>}
                    </>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
