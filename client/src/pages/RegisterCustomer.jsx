import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Alert, Button, Card, Field } from '../components/ui'
import { check } from '../lib/validators'

const FIELDS = ['name', 'email', 'phone', 'password']

export default function RegisterCustomer() {
  const { registerCustomer } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState({ name: '', email: '', phone: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const onChange = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    const errs = check(values, FIELDS)
    if (!errs.password && values.confirm !== values.password) errs.confirm = 'Passwords do not match'
    setErrors(errs)
    setFormError('')
    if (Object.keys(errs).length) return

    setSubmitting(true)
    try {
      const { name, email, phone, password } = values
      await registerCustomer({ name, email, phone, password })
      navigate('/customer', { replace: true })
    } catch (err) {
      setFormError(err.message)
      setErrors(err.fields || {})
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-bold">Create your account</h1>
      <p className="mt-1 text-stone-600">Rescue good food from places near you at a lower price.</p>

      <Card className="mt-6">
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <Alert>{formError}</Alert>
          <Field id="name" label="Full name" autoComplete="name" value={values.name} onChange={onChange} error={errors.name} />
          <Field id="email" type="email" label="Email" autoComplete="email" value={values.email} onChange={onChange} error={errors.email} />
          <Field id="phone" type="tel" label="Phone number" autoComplete="tel" placeholder="01XXXXXXXXX" value={values.phone} onChange={onChange} error={errors.phone} />
          <Field id="password" type="password" label="Password" autoComplete="new-password" hint="At least 8 characters" value={values.password} onChange={onChange} error={errors.password} />
          <Field id="confirm" type="password" label="Confirm password" autoComplete="new-password" value={values.confirm} onChange={onChange} error={errors.confirm} />
          <Button type="submit" loading={submitting} className="w-full">
            Create account
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-sm text-stone-600">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-brand-700 hover:underline">
          Log in
        </Link>
        <br />
        Own a restaurant, bakery or café?{' '}
        <Link to="/register/partner" className="font-semibold text-brand-700 hover:underline">
          Register as a Food Partner
        </Link>
      </p>
    </div>
  )
}
