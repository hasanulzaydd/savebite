import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { homePathFor } from '../lib/roles'
import { Alert, Button, Card, Field } from '../components/ui'
import { check } from '../lib/validators'

export default function Login() {
  const { login, notice } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const onChange = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    const errs = check(values, ['email'])
    if (!values.password) errs.password = 'Password is required'
    setErrors(errs)
    setFormError('')
    if (Object.keys(errs).length) return

    setSubmitting(true)
    try {
      const user = await login(values.email, values.password)
      const from = location.state?.from
      navigate(from && from.startsWith(homePathFor(user)) ? from : homePathFor(user), { replace: true })
    } catch (err) {
      setFormError(err.message)
      setErrors(err.fields || {})
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-bold">Welcome back</h1>
      <p className="mt-1 text-stone-600">Log in to your SaveBite account.</p>

      <Card className="mt-6">
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <Alert tone="warning">{!formError && notice}</Alert>
          <Alert>{formError}</Alert>
          <Field id="email" type="email" label="Email" autoComplete="email" value={values.email} onChange={onChange} error={errors.email} />
          <Field id="password" type="password" label="Password" autoComplete="current-password" value={values.password} onChange={onChange} error={errors.password} />
          <Button type="submit" loading={submitting} className="w-full">
            Log in
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-sm text-stone-600">
        New here?{' '}
        <Link to="/register" className="font-semibold text-brand-700 hover:underline">
          Create a customer account
        </Link>{' '}
        or{' '}
        <Link to="/register/partner" className="font-semibold text-brand-700 hover:underline">
          register your business
        </Link>
      </p>
    </div>
  )
}
