import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Card, EmptyState, Field } from '../../components/ui'
import { linkClass } from '../../components/buttonClass'
import { api } from '../../lib/api'
import { formatDate } from '../../lib/format'

function SuspensionReview({ partner, onRestored }) {
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function restore(event) {
    event.preventDefault()
    if (saving || !note.trim()) return
    setSaving(true)
    setError('')
    try {
      await api('/api/admin/partners/' + partner._id + '/lift-suspension', {
        method: 'PATCH', body: { suspensionReviewNote: note.trim() },
      })
      onRestored(partner)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="space-y-4">
      <h2 className="text-title">{partner.businessName} · {partner.area}</h2>
      <Alert tone="warning">{partner.listingSuspensionReason} · {formatDate(partner.listingSuspendedAt)}</Alert>
      <Link className={linkClass} to={'/admin/quality-reports?partner=' + partner._id}>Review this business’s reports</Link>
      <form onSubmit={restore} className="space-y-3">
        <Field as="textarea" id={'review-' + partner._id} label="Reason for restoring listing access"
          rows={3} maxLength={500} required value={note} disabled={saving}
          onChange={event => setNote(event.target.value)}
          hint="Previous reports stay in the history. Only new upheld reports will count toward another suspension." />
        <Alert>{error}</Alert>
        <Button type="submit" disabled={!note.trim()} loading={saving}>Lift suspension</Button>
      </form>
    </Card>
  )
}

export default function SuspendedPartners() {
  const [partners, setPartners] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    api('/api/admin/suspended-partners')
      .then(data => { if (active) setPartners(data.partners) })
      .catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [])

  function restored(partner) {
    setPartners(rows => rows.filter(row => row._id !== partner._id))
    setNotice(partner.businessName + ' can create new listings again.')
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <h1 className="text-display">Suspended businesses</h1>
      <p className="text-body text-muted">Three upheld reports in 30 days suspend new listings until an admin reviews the business.</p>
      <Alert>{error}</Alert>
      <Alert tone="success">{notice}</Alert>
      {!partners && !error && <p role="status">Loading businesses…</p>}
      {partners?.length === 0 && <EmptyState>No businesses have a listing suspension.</EmptyState>}
      {partners?.map(partner => <SuspensionReview key={partner._id} partner={partner} onRestored={restored} />)}
    </div>
  )
}
