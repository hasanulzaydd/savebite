import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Alert, Button, Card, Checkbox, Field, Stepper } from '../components/ui'
import { linkClass } from '../components/buttonClass'
import { BusinessInfoFields, LicenceField } from '../components/BusinessFields'
import PartnerLocationPicker from '../components/PartnerLocationPicker'
import { check, BUSINESS_TYPES } from '../lib/validators'

const STEPS = [
  { label: 'Account', title: 'Your account', fields: ['name', 'email', 'phone', 'password'] },
  { label: 'Business', title: 'Business details', fields: ['businessName', 'businessType', 'address', 'area'] },
  { label: 'Location', title: 'Shop location', fields: ['location'] },
  { label: 'Licence', title: 'Licence & review', fields: ['tradeLicenseNumber'] },
]

const EMPTY = {
  name: '', email: '', phone: '', password: '', confirm: '',
  businessName: '', businessType: '', address: '', area: '', location: null, tradeLicenseNumber: '',
}

export default function RegisterPartner() {
  const { registerPartner } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const onChange = (e) => {
    const { name, value } = e.target
    setValues((current) => ({
      ...current,
      [name]: value,
      ...(['address', 'area'].includes(name) ? { location: null } : {}),
    }))
  }

  function validateStep(i) {
    const errs = check(values, STEPS[i].fields)
    if (i === 0 && !errs.password && values.confirm !== values.password) errs.confirm = 'Passwords do not match'
    if (i === 2 && !values.location) errs.location = 'Choose your shop location on the map'
    return errs
  }

  async function onSubmit(e) {
    e.preventDefault()
    const errs = validateStep(step)
    setErrors(errs)
    setFormError('')
    if (Object.keys(errs).length) return

    if (step < STEPS.length - 1) {
      setStep(step + 1)
      return
    }
    if (!confirmed) {
      setFormError('Please confirm that the details are correct.')
      return
    }

    setSubmitting(true)
    try {
      // eslint-disable-next-line no-unused-vars
      const { confirm, ...body } = values
      await registerPartner(body)
      navigate('/partner', { replace: true })
    } catch (err) {
      setFormError(err.message)
      const fields = err.fields || {}
      setErrors(fields)
      // Jump back to the step that holds the first field the server rejected
      const badStep = STEPS.findIndex((s) => s.fields.some((f) => fields[f]))
      if (badStep !== -1) setStep(badStep)
    } finally {
      setSubmitting(false)
    }
  }

  const typeLabel = BUSINESS_TYPES.find((t) => t.value === values.businessType)?.label

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <h1 className="text-heading">Become a Food Partner</h1>
      <p className="mt-1 text-body text-muted">Sell your surplus food instead of throwing it away. Our team verifies every business before it goes live.</p>

      <div className="mt-6">
        <Stepper steps={STEPS.map((s) => s.label)} current={step} />
      </div>

      <Card className="mt-4">
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <h2 className="text-title">{STEPS[step].title}:</h2>
          <Alert>{formError}</Alert>

          {step === 0 && (
            <>
              <Field id="name" label="Your full name" autoComplete="name" value={values.name} onChange={onChange} error={errors.name} />
              <Field id="email" type="email" label="Email" autoComplete="email" value={values.email} onChange={onChange} error={errors.email} />
              <Field id="phone" type="tel" label="Phone number" autoComplete="tel" placeholder="01XXXXXXXXX" value={values.phone} onChange={onChange} error={errors.phone} />
              <Field id="password" type="password" label="Password" autoComplete="new-password" hint="At least 8 characters" value={values.password} onChange={onChange} error={errors.password} />
              <Field id="confirm" type="password" label="Confirm password" autoComplete="new-password" value={values.confirm} onChange={onChange} error={errors.confirm} />
            </>
          )}

          {step === 1 && <BusinessInfoFields values={values} errors={errors} onChange={onChange} />}

          {step === 2 && (
            <div className="space-y-3">
              <p className="text-body text-muted">
                Your business address and map point are required so customers can find your shop.
              </p>
              <Alert>{errors.location}</Alert>
              <PartnerLocationPicker
                location={values.location}
                onLocationChange={(location) => {
                  setValues((current) => ({ ...current, location }))
                  setErrors((current) => ({ ...current, location: undefined }))
                }}
              />
            </div>
          )}

          {step === 3 && (
            <>
              <LicenceField values={values} errors={errors} onChange={onChange} />
              <div className="rounded-md bg-surface-sunken p-4 text-body">
                <p className="mb-2 text-label">Review your application</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-ink">
                  <dt className="text-muted">Owner</dt>
                  <dd>{values.name} · {values.phone}</dd>
                  <dt className="text-muted">Email</dt>
                  <dd className="break-all">{values.email}</dd>
                  <dt className="text-muted">Business</dt>
                  <dd>{values.businessName} ({typeLabel})</dd>
                  <dt className="text-muted">Address</dt>
                  <dd>{values.address}, {values.area}</dd>
                  <dt className="text-muted">Map point</dt>
                  <dd>{values.location?.lat.toFixed(5)}, {values.location?.lng.toFixed(5)}</dd>
                </dl>
              </div>
              <Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)}>
                I confirm these details are correct and match my trade licence.
              </Checkbox>
            </>
          )}

          <div className="flex gap-3 pt-2">
            {step > 0 && (
              <Button type="button" variant="secondary" onClick={() => { setErrors({}); setFormError(''); setStep(step - 1) }}>
                Back
              </Button>
            )}
            <Button type="submit" loading={submitting} className="flex-1">
              {step < STEPS.length - 1 ? 'Continue' : 'Submit application'}
            </Button>
          </div>
        </form>
      </Card>

      <p className="mt-6 text-center text-body text-muted">
        Already registered?{' '}
        <Link to="/login" className={linkClass}>
          Log in
        </Link>
      </p>
    </div>
  )
}
