import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { Alert, Button, Card, Field, StatusBadge } from '../../components/ui'
import { formatDate } from '../../lib/format'
import { linkClass } from '../../components/buttonClass'
import Spinner from '../../components/Spinner'
import { BlockAccount } from '../../components/AccountReview'

export default function ApplicationDetail() {
  const { id } = useParams()
  const [app, setApp] = useState(null)
  const [error, setError] = useState('')
  const [mode, setMode] = useState(null) // 'approve' | 'reject' while confirming
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')

  useEffect(() => {
    api(`/api/admin/partners/${id}`)
      .then((d) => setApp(d.application))
      .catch((err) => setError(err.message))
  }, [id])

  async function decide(action) {
    if (action === 'reject' && reason.trim().length < 5) {
      setReasonError('Give a reason of at least 5 characters')
      return
    }
    setBusy(true)
    setError('')
    try {
      const d = await api(`/api/admin/partners/${id}/${action}`, {
        method: 'PATCH',
        body: action === 'reject' ? { reason: reason.trim() } : undefined,
      })
      setApp(d.application)
      setMode(null)
      setDone(action === 'approve' ? 'Application approved. This partner can now post listings.' : 'Application rejected. The partner can see your reason and resubmit.')
    } catch (err) {
      setError(err.message)
      if (err.fields?.reason) setReasonError(err.fields.reason)
    } finally {
      setBusy(false)
    }
  }

  if (!app) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <BackLink />
        {error ? <div className="mt-4"><Alert>{error}</Alert></div> : <Spinner full />}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <BackLink status={app.approvalStatus} />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="text-heading">{app.businessName}</h1>
        <StatusBadge status={app.approvalStatus} />
      </div>
      <p className="mt-1 text-body text-muted">Submitted {formatDate(app.submittedAt)}</p>

      <div className="mt-6 space-y-6">
        <Alert tone="success">{done}</Alert>
        <Alert>{error}</Alert>

        <div className="grid gap-3 md:grid-cols-2">
          <Card>
            <h2 className="mb-4 text-title">Business:</h2>
            <dl className="space-y-3 text-body">
              <Row label="Business name" value={app.businessName} />
              <Row label="Type" value={<span className="capitalize">{app.businessType}</span>} />
              <Row label="Address" value={app.address} />
              <Row label="Area" value={app.area} />
              <Row label="Trade licence number" value={app.tradeLicenseNumber} />
            </dl>
          </Card>
          <Card>
            <h2 className="mb-4 text-title">Owner:</h2>
            <dl className="space-y-3 text-body">
              <Row label="Name" value={app.owner?.name} />
              <Row label="Email" value={app.owner?.email} />
              <Row label="Phone" value={app.owner?.phone} />
              <Row label="Account" value={<span className="capitalize">{app.owner?.status}</span>} />
            </dl>
          </Card>
        </div>

        {app.approvalStatus !== 'pending' && (
          <Card>
            <h2 className="mb-4 text-title">Decision:</h2>
            <dl className="space-y-3 text-body">
              <Row label="Result" value={<StatusBadge status={app.approvalStatus} />} />
              <Row label="Reviewed by" value={app.reviewedBy?.name} />
              <Row label="Reviewed at" value={formatDate(app.reviewedAt)} />
              {app.rejectionReason && <Row label="Reason" value={app.rejectionReason} />}
            </dl>
          </Card>
        )}

        {app.approvalStatus === 'pending' && (
          <Card>
            <h2 className="text-title">Review:</h2>
            <p className="mt-1 text-body text-muted">Check that the business name and address match the trade licence before deciding.</p>

            {mode === null && (
              <div className="mt-4 flex flex-wrap gap-3">
                <Button onClick={() => setMode('approve')}>Approve</Button>
                <Button variant="secondary" onClick={() => setMode('reject')}>
                  Reject
                </Button>
              </div>
            )}

            {mode === 'approve' && (
              <div className="mt-4 rounded-md bg-surface-sunken p-4">
                <p className="text-body text-ink">
                  Approve <strong>{app.businessName}</strong>? They will be able to post listings straight away.
                </p>
                <div className="mt-3 flex gap-3">
                  <Button variant="ghost" onClick={() => setMode(null)} disabled={busy}>
                    Cancel
                  </Button>
                  <Button onClick={() => decide('approve')} loading={busy}>
                    Yes, approve
                  </Button>
                </div>
              </div>
            )}

            {mode === 'reject' && (
              <div className="mt-4 space-y-3 rounded-md bg-surface-sunken p-4">
                <Field
                  id="reason"
                  as="textarea"
                  rows={3}
                  label="Reason for rejection (shown to the partner)"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value)
                    setReasonError('')
                  }}
                  error={reasonError}
                  placeholder="e.g. The trade licence number does not match the business name."
                />
                <div className="flex gap-3">
                  <Button variant="ghost" onClick={() => setMode(null)} disabled={busy}>
                    Cancel
                  </Button>
                  <Button variant="danger" onClick={() => decide('reject')} loading={busy}>
                    Reject application
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )}

        {app.approvalStatus === 'approved' && app.owner && (
          <Card className="space-y-3">
            <h2 className="text-title">Account:</h2>
            <p className="text-body text-muted">Block this partner if fraud is confirmed. They won’t be able to log in or post listings.</p>
            <BlockAccount user={app.owner} onChange={(owner) => setApp({ ...app, owner })} />
          </Card>
        )}
      </div>
    </div>
  )
}

function BackLink({ status }) {
  return (
    <Link to={`/admin/applications${status ? `?status=${status}` : ''}`} className={linkClass}>
      ← All applications
    </Link>
  )
}

function Row({ label, value }) {
  return (
    <div>
      <dt className="text-caption text-muted uppercase">{label}</dt>
      <dd className="mt-0.5 text-label text-ink">{value || '—'}</dd>
    </div>
  )
}
