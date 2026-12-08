import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../lib/api'
import { check, BUSINESS_TYPES } from '../../lib/validators'
import { Alert, Button, Card, StatusBadge } from '../../components/ui'
import { formatDate } from '../../lib/format'
import { BusinessInfoFields, LicenceField } from '../../components/BusinessFields'
import Spinner from '../../components/Spinner'
import ApprovedDashboard from './ApprovedDashboard'

const BUSINESS_FIELDS = ['businessName', 'businessType', 'address', 'area', 'tradeLicenseNumber']

export default function PartnerDashboard() {
  const { user, partner, setPartner } = useAuth()
  const location = useLocation()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Re-read the application so a decision made by the admin shows up without logging in again
  useEffect(() => {
    api('/api/partner/application')
      .then((d) => setPartner(d.partner))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [setPartner])

  if (loading && !partner) return <Spinner full />

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-heading">{partner?.businessName || 'Partner dashboard'}</h1>
        {partner && <StatusBadge status={partner.approvalStatus} />}
      </div>
      <p className="mt-1 text-body text-muted">Signed in as {user.name}</p>

      <div className="mt-6 space-y-6">
        <Alert>{error}</Alert>
        {partner?.approvalStatus === 'pending' && <Pending partner={partner} />}
        {partner?.approvalStatus === 'rejected' && <Rejected partner={partner} onResubmitted={setPartner} />}
        {partner?.approvalStatus === 'approved' && (
          <Approved
            partner={partner}
            setPartner={setPartner}
            view={location.pathname.split('/')[2] || 'dashboard'}
          />
        )}
      </div>
    </div>
  )
}

function BusinessSummary({ partner }) {
  const type = BUSINESS_TYPES.find((t) => t.value === partner.businessType)?.label
  return (
    <dl className="grid gap-x-6 gap-y-3 text-body sm:grid-cols-2">
      <Item label="Business type" value={type} />
      <Item label="Area" value={partner.area} />
      <Item label="Address" value={partner.address} wide />
      <Item label="Trade licence" value={partner.tradeLicenseNumber} />
      <Item label="Submitted" value={formatDate(partner.submittedAt)} />
    </dl>
  )
}

function Item({ label, value, wide }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <dt className="text-caption text-muted uppercase">{label}</dt>
      <dd className="mt-0.5 text-label text-ink">{value || '—'}</dd>
    </div>
  )
}

function Pending({ partner }) {
  return (
    <>
      <Alert tone="info">
        <p className="text-label">Your application is being reviewed</p>
        <p className="mt-1">An admin is checking your business details and trade licence. You can post surplus food as soon as you are approved.</p>
      </Alert>
      <Card>
        <h2 className="mb-4 text-title">Submitted details:</h2>
        <BusinessSummary partner={partner} />
      </Card>
    </>
  )
}

function Approved({ partner, setPartner, view }) {
  return (
    <>
      <Alert tone="success">
        <p className="text-label">You're approved</p>
        <p className="mt-1">Approved on {formatDate(partner.reviewedAt)}. Your listings will be visible to customers.</p>
      </Alert>
      <ApprovedDashboard partner={partner} setPartner={setPartner} view={view} />
    </>
  )
}

function Rejected({ partner, onResubmitted }) {
  const [editing, setEditing] = useState(false)
  const [values, setValues] = useState(() => Object.fromEntries(BUSINESS_FIELDS.map((f) => [f, partner[f] || ''])))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const onChange = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    const errs = check(values, BUSINESS_FIELDS)
    setErrors(errs)
    setFormError('')
    if (Object.keys(errs).length) return
    setSaving(true)
    try {
      const d = await api('/api/partner/application', { method: 'PUT', body: values })
      onResubmitted(d.partner)
    } catch (err) {
      setFormError(err.message)
      setErrors(err.fields || {})
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Alert>
        <p className="text-label">Your application was not approved</p>
        <p className="mt-1">
          <span className="text-label">Reason:</span> {partner.rejectionReason}
        </p>
        <p className="mt-1">Fix the details below and send it again for review.</p>
      </Alert>

      <Card>
        {editing ? (
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <h2 className="text-title">Update your application:</h2>
            <Alert>{formError}</Alert>
            <BusinessInfoFields values={values} errors={errors} onChange={onChange} />
            <LicenceField values={values} errors={errors} onChange={onChange} />
            <div className="flex gap-3">
              <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving} className="flex-1">
                Resubmit for review
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 className="text-title">Submitted details:</h2>
              <Button onClick={() => setEditing(true)}>Edit and resubmit</Button>
            </div>
            <BusinessSummary partner={partner} />
          </>
        )}
      </Card>
    </>
  )
}
