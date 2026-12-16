import { useEffect, useState } from 'react'
import { Alert, Button, Card, Field } from './ui'
import { api } from '../lib/api'

const categories = {
  partner: ['ingredients', 'packaging', 'utilities', 'wages', 'rent', 'transport', 'other'],
  platform: ['hosting', 'database', 'domain', 'marketing', 'paymentProcessing', 'maintenance', 'other'],
}
const money = new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT' })
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Dhaka' })
const day = value => calendar.format(new Date(value))
const label = key => key === 'paymentProcessing' ? 'Payment processing' : key[0].toUpperCase() + key.slice(1)

function ExpenseForm({ action, row, scope, endpoint, date, onSaved, onCancel }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [today] = useState(() => day(Date.now()))
  const initial = today.startsWith(date) ? today : date.length === 4 ? date + '-01-01' : date + '-01'
  const voiding = action === 'void'

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    const input = Object.fromEntries(new FormData(event.currentTarget))
    if (!voiding) {
      input.amount = Number(input.amount)
      input.description = input.description.trim()
      if (!input.description) return setError('Enter a description.')
    }
    if (row) {
      input.action = action
      input.reason = input.reason.trim()
      if (!input.reason) return setError('Explain the change.')
    }
    setError('')
    setSaving(true)
    try {
      const result = await api(row ? endpoint + '/' + row.id : endpoint, {
        method: row ? 'PATCH' : 'POST', body: input,
      })
      onSaved(result.expense)
    } catch (err) {
      setError(Object.values(err.fields || {})[0] || err.message)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-md bg-surface-sunken p-4">
      <h3 className="text-title">{voiding ? 'Void expense' : row ? 'Correct expense' : 'New expense'}</h3>
      {voiding ? (
        <p className="break-words text-body">
          Exclude {money.format(row.amount)} for {row.description} from profit calculations?
          The record stays in your history. This cannot be undone.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field as="select" id="expense-category" name="category" label="Category" required defaultValue={row?.category || ''}>
            <option value="">Choose a category</option>
            {categories[scope].map(key => <option key={key} value={key}>{label(key)}</option>)}
          </Field>
          <Field id="expense-amount" name="amount" label="Amount (BDT)" type="number" min="0.01" step="0.01"
            required defaultValue={row?.amount} />
          <Field id="expense-date" name="expenseDate" label="Expense date (Dhaka)" type="date" required
            max={today} defaultValue={row ? day(row.expenseDate) : initial > today ? today : initial} />
          <Field id="expense-description" name="description" label="Description" required maxLength={500}
            defaultValue={row?.description} />
        </div>
      )}
      {row && <Field id="expense-reason" name="reason" label="Reason for change" maxLength={500} required />}
      <Alert>{error}</Alert>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={saving}>{voiding ? 'Confirm void' : row ? 'Save correction' : 'Save expense'}</Button>
        <Button type="button" variant="secondary" disabled={saving} onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}

// Remount for a new reporting period so edits cannot carry across accounts or dates.
export default function ExpenseManager({ period, date, scope = 'partner', businessId, onChanged }) {
  const [today] = useState(() => day(Date.now()))
  const readOnly = Boolean(businessId)
  const endpoint = readOnly ? '/api/admin/analytics/partners/' + businessId + '/expenses'
    : scope === 'platform' ? '/api/admin/expenses' : '/api/partner/expenses'
  const [data, setData] = useState(null)
  const [editing, setEditing] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true
    const query = new URLSearchParams({ period, date })
    api(endpoint + '?' + query)
      .then(result => { if (active) setData(result) })
      .catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [endpoint, period, date, revision])

  function saved(expense) {
    const moved = !day(expense.expenseDate).startsWith(date)
    setNotice(expense.status === 'voided' ? 'Expense voided.' : moved
      ? 'Expense saved for ' + day(expense.expenseDate) + ', outside this report.' : 'Expense saved.')
    setEditing(null)
    setError('')
    setData(null)
    setRevision(value => value + 1)
    onChanged()
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-title">Expense history · {date}</h2>
        {!readOnly && !editing && <Button disabled={date > today.slice(0, date.length)}
          onClick={() => { setNotice(''); setEditing({ action: 'create' }) }}>Add expense</Button>}
      </div>
      <Alert tone="success">{notice}</Alert>
      {editing && !readOnly && <ExpenseForm {...editing} scope={scope} endpoint={endpoint} date={date}
        onSaved={saved} onCancel={() => setEditing(null)} />}
      {error && (
        <div className="space-y-2">
          <Alert>{error}</Alert>
          <Button variant="secondary" onClick={() => { setError(''); setRevision(value => value + 1) }}>Retry expenses</Button>
        </div>
      )}
      {!data && !error && <p role="status">Loading expenses…</p>}
      {data?.expenses.length === 0 && <p className="text-body text-muted">No expenses recorded for this period.</p>}
      {data?.expenses.map(row => (
        <article key={row.id} className="space-y-2 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-label">{label(row.category)} · {day(row.expenseDate)}</h3>
            <strong className="tabular-nums">{money.format(row.amount)}{row.status === 'voided' && ' · Voided'}</strong>
          </div>
          <p className="break-words text-body">{row.description}</p>
          {row.history.length > 0 && (
            <details className="text-small">
              <summary className="cursor-pointer font-medium">Change history ({row.history.length})</summary>
              {row.history.map((change, index) => (
                <p key={index} className="mt-2 break-words">
                  {day(change.changedAt)} · {change.action === 'void' ? 'Voided' : 'Corrected'} · {change.reason}
                  <br />Previous entry: {day(change.expenseDate)} · {label(change.category)} · {money.format(change.amount)} · {change.description}
                </p>
              ))}
            </details>
          )}
          {!readOnly && !editing && row.status === 'active' && (
            <div className="flex gap-2">
              {['correct', 'void'].map(action => (
                <Button key={action} variant="secondary" onClick={() => {
                  setNotice('')
                  setEditing({ action, row })
                }}>{label(action)}</Button>
              ))}
            </div>
          )}
        </article>
      ))}
      {data && <p className="border-t border-border pt-4 text-label">Active expenses · {money.format(data.total)}</p>}
    </Card>
  )
}
