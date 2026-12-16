import { useState } from 'react'
import { ReportQueue } from '../../components/QualityReportDetails'
import { Alert, Button, Field } from '../../components/ui'
import { api } from '../../lib/api'

function PartnerReply({ report, refresh }) {
  const [reply, setReply] = useState('')
  const [saving, setSaving] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (!reply.trim() || saving || sent) return
    setSaving(true)
    setError('')
    try {
      await api('/api/partner/quality-reports/' + report._id + '/reply', {
        method: 'POST', body: { partnerReply: reply.trim() },
      })
      setSent(true)
      refresh()
    } catch (err) {
      setError(err.message)
      if (err.status === 409) refresh()
    } finally {
      setSaving(false)
    }
  }

  if (report.status !== 'pending') return null
  if (sent) return <Alert tone="success">Reply submitted.</Alert>
  return (
    <form onSubmit={submit} className="space-y-3">
      <Field as="textarea" id={'reply-' + report._id} label="Your reply" rows={3} required
        value={reply} onChange={event => setReply(event.target.value)} maxLength={500} disabled={saving}
        hint="You can reply once. The customer and admin will see your response." />
      <Alert>{error}</Alert>
      <Button type="submit" loading={saving} disabled={!reply.trim()}>Submit reply</Button>
    </form>
  )
}

export default function PartnerQualityReports() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <h1 className="text-display">Quality reports</h1>
      <p className="text-body text-muted">Review customer evidence and explain what happened before the admin decides.</p>
      <ReportQueue endpoint="/api/partner/quality-reports">
        {(report, refresh) => <PartnerReply report={report} refresh={refresh} />}
      </ReportQueue>
    </div>
  )
}
