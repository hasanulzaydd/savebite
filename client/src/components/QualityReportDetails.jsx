import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { formatDate } from '../lib/format'
import { Alert, Button, Card, EmptyState, Field } from './ui'

export const categories = {
  spoiled: 'Spoiled food', wrongItem: 'Wrong item', missingItem: 'Missing item',
  damagedPackaging: 'Damaged packaging', other: 'Other',
}

const decisions = { warning: 'Partner warned', reject: 'Report rejected', refund: 'Refund approved' }

function Evidence({ id }) {
  const [src, setSrc] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    let url
    api('/api/quality-reports/' + id + '/photo', { responseType: 'blob' })
      .then(blob => {
        if (!active) return
        url = URL.createObjectURL(blob)
        setSrc(url)
      })
      .catch(err => { if (active) setError(err.message) })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [id])
  if (error) return <Alert>{error}</Alert>
  if (!src) return <p role="status">Loading photo…</p>
  return <img className="max-h-96 max-w-full rounded-md object-contain" alt="Food quality evidence" src={src} />
}

export default function QualityReportDetails({ report }) {
  const [showPhoto, setShowPhoto] = useState(false)
  return (
    <div className="space-y-4 border-t border-border pt-4 text-body">
      <div>
        <h3 className="text-title">{categories[report.category]}</h3>
        <p className="mt-1 whitespace-pre-wrap break-words">{report.description}</p>
      </div>
      <Button type="button" variant="secondary" aria-expanded={showPhoto} onClick={() => setShowPhoto(!showPhoto)}>
        {showPhoto ? 'Hide photo' : 'View photo'}
      </Button>
      {showPhoto && <Evidence key={report._id} id={report._id} />}
      {report.partnerReply && (
        <div className="rounded-md bg-surface-sunken p-4">
          <h3 className="text-label">Partner reply · {formatDate(report.partnerRepliedAt)}</h3>
          <p className="mt-1 whitespace-pre-wrap break-words">{report.partnerReply}</p>
        </div>
      )}
      {report.decision ? (
        <div>
          <h3 className="text-label">{decisions[report.decision]} · {formatDate(report.reviewedAt)}</h3>
          <p className="mt-1 whitespace-pre-wrap break-words">{report.adminNote}</p>
        </div>
      ) : <Alert tone="info">Awaiting an admin decision.</Alert>}
      {report.refundStatus === 'approved' && (
        <Alert tone="warning">৳{report.refundAmount.toFixed(2)} approved. Manual repayment is pending.</Alert>
      )}
      {report.refundStatus === 'completed' && (
        <Alert tone="success">Manual repayment of ৳{report.refundAmount.toFixed(2)} confirmed on {formatDate(report.refundedAt)}.</Alert>
      )}
    </div>
  )
}

const states = { pending: 'Submitted', replied: 'Partner replied', upheld: 'Upheld', rejected: 'Rejected' }

// Keep evidence and order information consistent across the two review screens.
export function ReportQueue({ endpoint, admin = false, children }) {
  const [rows, setRows] = useState(null)
  const [filter, setFilter] = useState('')
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true
    api(endpoint)
      .then(data => { if (active) setRows(data.reports) })
      .catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [endpoint, revision])

  function refresh() {
    setError('')
    setRevision(value => value + 1)
  }

  const visible = rows?.filter(row => !filter || row.status === filter)
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field id="report-filter" label="Report status" as="select" value={filter}
          onChange={event => setFilter(event.target.value)}>
          <option value="">All reports</option>
          {Object.entries(states).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Field>
        <Button variant="secondary" onClick={refresh}>Refresh reports</Button>
      </div>
      <Alert>{error}</Alert>
      {!rows && !error && <p role="status">Loading reports…</p>}
      {visible?.length === 0 && <EmptyState>No reports match this view.</EmptyState>}
      {visible?.map(report => (
        <Card key={report._id} className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-title">{admin ? report.partner?.businessName : categories[report.category]}</h2>
              <p className="text-small text-muted">
                {admin && report.customer?.name && report.customer.name + ' · '}
                Submitted {formatDate(report.createdAt)}
              </p>
            </div>
            <span className="rounded-full bg-olive px-3 py-1 text-small">{states[report.status]}</span>
          </div>
          {report.order && (
            <div className="space-y-1 break-words text-small">
              <p>Order #{report.order._id} · Picked up {formatDate(report.order.completedAt)}</p>
              {admin && <p>
                Food ৳{report.order.subtotalPrice ?? '—'} · Discount ৳{report.order.voucherDiscount ?? 0}
                {' · '}Packaging ৳{report.order.packagingFee ?? 0} · Service fee ৳{report.order.serviceFee ?? 0}
                {' · '}Total paid ৳{report.order.totalPrice ?? '—'}
              </p>}
            </div>
          )}
          <QualityReportDetails report={report} />
          {children(report, refresh)}
        </Card>
      ))}
    </section>
  )
}
