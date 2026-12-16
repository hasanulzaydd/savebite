import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Field } from './ui'
import { linkClass } from './buttonClass'
import { api } from '../lib/api'
import { formatDate } from '../lib/format'
import { categories } from './QualityReportDetails'

const formats = ['image/jpeg', 'image/png', 'image/webp']

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = () => reject(new Error('Could not read the photo. Choose another file.'))
    reader.readAsDataURL(file)
  })
}

export default function QualityReportForm({ order, onSubmitted }) {
  const [open, setOpen] = useState(false)
  const [expired, setExpired] = useState(false)
  const [description, setDescription] = useState('')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [submitted, setSubmitted] = useState(null)
  const report = order.qualityReport || submitted

  useEffect(() => {
    if (!order.canReport || !order.reportDeadline) return
    const remaining = new Date(order.reportDeadline).getTime() - Date.now()
    const timer = setTimeout(() => setExpired(true), Math.max(0, remaining))
    return () => clearTimeout(timer)
  }, [order.canReport, order.reportDeadline])

  useEffect(() => {
    if (file) return () => URL.revokeObjectURL(file.preview)
  }, [file])

  function choosePhoto(event) {
    const photo = event.target.files[0]
    setError('')
    setFile(null)
    if (!photo) return
    if (!formats.includes(photo.type) || !photo.size || photo.size > 2 * 1024 * 1024) {
      event.target.value = ''
      setError('Choose a JPEG, PNG or WebP photo up to 2 MB.')
      return
    }
    setFile({ photo, preview: URL.createObjectURL(photo) })
  }

  async function submit(event) {
    event.preventDefault()
    if (saving || !file || expired) return
    const category = event.currentTarget.elements.category.value
    setSaving(true)
    setError('')
    try {
      const result = await api('/api/customer/orders/' + order.id + '/quality-report', {
        method: 'POST',
        body: {
          category, description: description.trim(),
          photoContentType: file.photo.type, photo: await readPhoto(file.photo),
        },
      })
      setSubmitted(result.report)
      setFile(null)
      await onSubmitted()
    } catch (err) {
      setError(Object.values(err.fields || {})[0] || err.message)
      if (err.status === 409) await onSubmitted()
    } finally {
      setSaving(false)
    }
  }

  if (report) return (
    <div className="space-y-2">
      {submitted && <Alert tone="success">Your report was submitted.</Alert>}
      <Link className={linkClass} to={'/customer/quality-reports?report=' + report.id}>
        View quality report · {report.status}
      </Link>
    </div>
  )
  if ((!order.canReport || expired) && !saving) {
    return <p className="text-small text-muted">The 24-hour reporting window is closed.</p>
  }
  if (!open) return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" onClick={() => setOpen(true)}>Report a problem</Button>
      <span className="text-small text-muted">Report by {formatDate(order.reportDeadline)}</span>
    </div>
  )

  return (
    <form onSubmit={submit} className="space-y-4 border-t border-border pt-4">
      <h4 className="text-title">Report a food quality problem</h4>
      <p className="text-small text-muted">
        Submit by {formatDate(order.reportDeadline)}. The business and SaveBite admin can see your description and photo.
      </p>
      <Field id={'category-' + order.id} name="category" as="select" label="Problem category" required disabled={saving}>
        <option value="">Choose a problem</option>
        {Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </Field>
      <Field id={'issue-' + order.id} as="textarea" label="What happened?" required rows={4}
        value={description} onChange={event => setDescription(event.target.value)} disabled={saving}
        minLength={10} maxLength={500} hint={description.length + '/500 characters · Minimum 10'} />
      <Field id={'photo-' + order.id} type="file" label="Evidence photo" required disabled={saving}
        accept={formats.join(',')} onChange={choosePhoto} hint="JPEG, PNG or WebP up to 2 MB" />
      {file && <img src={file.preview} alt="Selected evidence" className="max-h-56 max-w-full rounded-md object-contain" />}
      <Alert>{error}</Alert>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={saving} disabled={!file || description.trim().length < 10}>Submit report</Button>
        <Button type="button" variant="secondary" disabled={saving}
          onClick={() => { setOpen(false); setFile(null); setDescription(''); setError('') }}>Cancel</Button>
      </div>
    </form>
  )
}
