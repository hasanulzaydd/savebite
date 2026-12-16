import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ReportQueue } from '../../components/QualityReportDetails'
import { Alert, Button, Field } from '../../components/ui'
import { linkClass } from '../../components/buttonClass'
import { api } from '../../lib/api'

function Decision({ report, refresh, onNotice }) {
  const [decision, setDecision] = useState('')
  const [note, setNote] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const repayment = report.refundStatus === 'approved'
  const total = report.order?.totalPrice
  const refundable = Number.isFinite(total) && total > 0

  async function submit(event) {
    event.preventDefault()
    if (saving || done || (repayment ? !confirmed : !decision || !note.trim())) return
    setSaving(true)
    setError('')
    try {
      const action = repayment ? 'refund' : 'decision'
      await api('/api/admin/quality-reports/' + report._id + '/' + action, {
        method: 'PATCH',
        body: repayment ? { confirmed } : { decision, adminNote: note.trim() },
      })
      setDone(true)
      onNotice(repayment ? 'Manual repayment recorded.' : 'Decision saved for ' + (report.partner?.businessName || 'this business') + '.')
      refresh()
    } catch (err) {
      setError(err.message)
      if (err.status === 409) refresh()
    } finally {
      setSaving(false)
    }
  }

  if (done || (!repayment && report.decision)) return null
  return (
    <form onSubmit={submit} className="space-y-3 border-t border-border pt-4">
      {repayment ? (
        <label className="flex items-start gap-3 text-body">
          <input type="checkbox" required checked={confirmed} disabled={saving}
            onChange={event => setConfirmed(event.target.checked)} />
          I verified that the customer received ৳{report.refundAmount.toFixed(2)} manually.
        </label>
      ) : (
        <>
          {!report.partnerReply && <Alert tone="info">The partner has not replied yet.</Alert>}
          <Field as="select" id={'decision-' + report._id} label="Final decision" required
            value={decision} disabled={saving} onChange={event => setDecision(event.target.value)}>
            <option value="">Choose a decision</option>
            <option value="refund" disabled={!refundable}>
              {refundable ? 'Approve full refund of ৳' + total.toFixed(2) : 'Refund unavailable · check order total'}
            </option>
            <option value="warning">Issue a warning</option>
            <option value="reject">Reject report</option>
          </Field>
          {decision === 'refund' && <Alert tone="warning">Approval records the amount owed. Repayment must be arranged manually.</Alert>}
          <Field id={'note-' + report._id} label="Reason for decision" as="textarea" rows={3}
            required maxLength={500} value={note} onChange={event => setNote(event.target.value)} disabled={saving}
            hint="The customer and partner will see this reason. Decisions are final." />
        </>
      )}
      <Alert>{error}</Alert>
      <Button type="submit" loading={saving} disabled={repayment ? !confirmed : !decision || !note.trim()}>
        {repayment ? 'Record manual repayment' : 'Save final decision'}
      </Button>
    </form>
  )
}

export default function AdminQualityReports() {
  const [params] = useSearchParams()
  const partner = params.get('partner')
  const [notice, setNotice] = useState('')
  const endpoint = '/api/admin/quality-reports' + (partner ? '?partner=' + encodeURIComponent(partner) : '')
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <h1 className="text-display">Disputes</h1>
      <div className="flex flex-wrap gap-4">
        <Link className={linkClass} to="/admin/suspended-partners">Suspended businesses</Link>
        {partner && <Link className={linkClass} to="/admin/quality-reports">Show all businesses</Link>}
      </div>
      <Alert tone="success">{notice}</Alert>
      <ReportQueue key={endpoint} endpoint={endpoint} admin>
        {(report, refresh) => (
          <Decision key={report.refundStatus} report={report} refresh={refresh} onNotice={setNotice} />
        )}
      </ReportQueue>
    </div>
  )
}
