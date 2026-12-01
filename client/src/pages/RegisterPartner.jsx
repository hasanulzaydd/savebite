import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Alert, Button, Card, Field } from '../components/ui'
import { BusinessInfoFields, LicenceField } from '../components/BusinessFields'
import { check, BUSINESS_TYPES } from '../lib/validators'

const STEPS = [
  { title: 'Your account', fields: ['name', 'email', 'phone', 'password'] },
  { title: 'Business details', fields: ['businessName', 'businessType', 'address', 'area'] },
  { title: 'Licence & review', fields: ['tradeLicenseNumber'] },
]

const EMPTY = {
  name: '', email: '', phone: '', password: '', confirm: '',
  businessName: '', businessType: '', address: '', area: '', tradeLicenseNumber: '',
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

  const onChange = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }))

  function validateStep(i) {
    const errs = check(values, STEPS[i].fields)
    if (i === 0 && !errs.password && values.confirm !== values.password) errs.confirm = 'Passwords do not match'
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
      <h1 className="text-2xl font-bold">Become a Food Partner</h1>
      <p className="mt-1 text-stone-600">Sell your surplus food instead of throwing it away. Our team verifies every business before it goes live.</p>

      <ol className="mt-6 grid grid-cols-3 gap-2" aria-label="Registration steps">
        {STEPS.map((s, i) => (
          <li key={s.title} aria-current={i === step ? 'step' : undefined}>
            <div className={`h-1.5 rounded-full ${i <= step ? 'bg-brand-600' : 'bg-stone-200'}`} />
            <p className={`mt-2 text-xs font-medium ${i === step ? 'text-brand-700' : 'text-stone-500'}`}>
              {i + 1}. {s.title}
            </p>
          </li>
        ))}
      </ol>

      <Card className="mt-4">
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <h2 className="text-lg font-semibold">{STEPS[step].title}</h2>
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
            <>
              <LicenceField values={values} errors={errors} onChange={onChange} />
              <div className="rounded-xl bg-stone-50 p-4 text-sm">
                <p className="mb-2 font-semibold text-stone-800">Review your application</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-stone-700">
                  <dt className="text-stone-500">Owner</dt>
                  <dd>{values.name} · {values.phone}</dd>
                  <dt className="text-stone-500">Email</dt>
                  <dd className="break-all">{values.email}</dd>
                  <dt className="text-stone-500">Business</dt>
                  <dd>{values.businessName} ({typeLabel})</dd>
                  <dt className="text-stone-500">Address</dt>
                  <dd>{values.address}, {values.area}</dd>
                </dl>
              </div>
              <label className="flex items-start gap-2 text-sm text-stone-700">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-4 accent-brand-600" />
                I confirm these details are correct and match my trade licence.
              </label>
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

      <p className="mt-6 text-center text-sm text-stone-600">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-brand-700 hover:underline">
          Log in
        </Link>
      </p>
    </div>
  )
}
