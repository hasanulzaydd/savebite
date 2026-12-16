// M3.4: the admin's block / dismiss / unblock actions, each asking for a short reason.
import { useState } from 'react'
import { api } from '../lib/api'
import { Alert, Button, Field } from './ui'

// One confirm step: a reason box, Cancel and the action. `endpoint` gets PATCH { note }.
export function ReasonAction({ id, label, confirmLabel, reasonLabel, hint, endpoint, variant = 'primary', onDone }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy || !note.trim()) return
    setBusy(true)
    setError('')
    try {
      onDone(await api(endpoint, { method: 'PATCH', body: { note: note.trim() } }))
    } catch (err) {
      setError(err.fields?.note || err.message)
      setBusy(false)
    }
  }

  if (!open) return <Button variant={variant} onClick={() => setOpen(true)}>{label}</Button>
  return (
    <form onSubmit={submit} className="w-full space-y-3 rounded-md bg-surface-sunken p-4">
      <Field id={id} as="textarea" rows={3} maxLength={500} required label={reasonLabel} hint={hint}
        value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} />
      <Alert>{error}</Alert>
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
        <Button type="submit" variant={variant} loading={busy} disabled={!note.trim()}>{confirmLabel}</Button>
      </div>
    </form>
  )
}

// Block a customer or partner directly (not from a flag).
export function BlockAccount({ user, onChange }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function unblock() {
    setBusy(true)
    setError('')
    try {
      onChange((await api(`/api/admin/users/${user.id}/unblock`, { method: 'PATCH' })).user)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (user.status === 'blocked') {
    return (
      <div className="space-y-3">
        <Alert tone="warning">This account is blocked{user.blockReason ? `: ${user.blockReason}` : '.'} It can’t log in, reserve or post listings.</Alert>
        <Alert>{error}</Alert>
        <Button variant="secondary" onClick={unblock} loading={busy}>Unblock account</Button>
      </div>
    )
  }
  return (
    <ReasonAction id={`block-${user.id}`} label="Block account" confirmLabel="Block account" variant="danger"
      reasonLabel="Reason for blocking" hint={user.role === 'customer'
        ? 'Kept on the account. They can’t log in or reserve until unblocked, and their upcoming reservations are cancelled.'
        : 'Kept on the account. The owner can’t log in, reserve or post listings until unblocked.'}
      endpoint={`/api/admin/users/${user.id}/block`} onDone={(d) => onChange(d.user)} />
  )
}
