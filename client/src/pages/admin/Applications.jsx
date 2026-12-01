import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { Alert, Card, StatusBadge } from '../../components/ui'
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
      <h1 className="text-2xl font-bold">Partner applications</h1>
      <p className="mt-1 text-stone-600">Check each business and its trade licence, then approve or reject it. Only approved partners can post listings.</p>

      <div role="tablist" className="mt-6 flex gap-2 overflow-x-auto overflow-y-hidden border-b border-stone-200">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={t === status}
            onClick={() => setParams({ status: t })}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-medium capitalize ${
              t === status ? 'border-brand-600 text-brand-700' : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            {t}
            <span className="rounded-full bg-stone-100 px-2 text-xs text-stone-600">{data.counts[t] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="mt-6">
        <Alert>{error}</Alert>
        {loading ? (
          <Spinner full />
        ) : data.applications.length === 0 ? (
          <Card className="text-center text-stone-500">No {status} applications.</Card>
        ) : (
          <ul className="space-y-3">
            {data.applications.map((a) => (
              <li key={a.id}>
                <Link
                  to={`/admin/applications/${a.id}`}
                  className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-brand-300 hover:shadow sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold">{a.businessName}</p>
                      <StatusBadge status={a.approvalStatus} />
                    </div>
                    <p className="mt-1 text-sm text-stone-600">
                      <span className="capitalize">{a.businessType}</span> · {a.area} · Licence {a.tradeLicenseNumber}
                    </p>
                    <p className="text-sm text-stone-500">
                      {a.owner?.name} · {a.owner?.email}
                    </p>
                  </div>
                  <div className="shrink-0 text-sm text-stone-500 sm:text-right">
                    <p>Submitted {formatDate(a.submittedAt)}</p>
                    {a.reviewedAt && <p>Reviewed {formatDate(a.reviewedAt)}</p>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
