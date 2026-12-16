import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Alert, Button, Card, EmptyState } from '../../components/ui'
import { linkClass } from '../../components/buttonClass'
import QualityReportDetails from '../../components/QualityReportDetails'
import { api } from '../../lib/api'
import { formatDate } from '../../lib/format'

const labels = { pending: 'Submitted', replied: 'Partner replied', upheld: 'Upheld', rejected: 'Rejected' }

export default function QualityReports() {
  const [params, setParams] = useSearchParams()
  const selected = params.get('report')
  const [reports, setReports] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true
    api('/api/customer/quality-reports')
      .then(data => { if (active) setReports(data.reports) })
      .catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [revision])

  const current = reports?.find(report => report._id === selected)
  const rows = current ? [current, ...reports.filter(report => report !== current)] : reports

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <header className="space-y-2">
        <h1 className="text-display">Quality reports</h1>
        <p className="text-body text-muted">
          Report a problem within 24 hours of pickup from the Completed tab in <Link className={linkClass} to="/customer/orders">Your orders</Link>.
        </p>
      </header>
      {error ? (
        <div className="space-y-3">
          <Alert>{error}</Alert>
          <Button onClick={() => { setError(''); setRevision(value => value + 1) }}>Try again</Button>
        </div>
      ) : !rows ? <p role="status">Loading reports…</p> : (
        <>
          {selected && !current && <Alert>That report is unavailable.</Alert>}
          {!rows.length && <EmptyState>Your submitted reports will appear here.</EmptyState>}
          {rows.map(report => (
            <Card key={report._id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-title">{report.partner?.businessName || 'SaveBite partner'}</h2>
                <span className="rounded-full bg-olive px-3 py-1 text-small">{labels[report.status]}</span>
              </div>
              <p className="text-small text-muted">
                Submitted {formatDate(report.createdAt)}
                {report.order && ' · Order #' + report.order._id.slice(-6)}
              </p>
              <Button variant="secondary" aria-expanded={current === report}
                onClick={() => setParams(current === report ? {} : { report: report._id })}>
                {current === report ? 'Hide details' : 'View details'}
              </Button>
              {current === report && <QualityReportDetails report={report} />}
            </Card>
          ))}
        </>
      )}
    </div>
  )
}
