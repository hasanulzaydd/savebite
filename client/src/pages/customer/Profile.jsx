//Email-bell FE (SK)

import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { Alert, Button, Card, Chip, Field, StatCard } from '../../components/ui'
import { api } from '../../lib/api'
import { ALLERGENS, allergenLabels, toggleValue } from '../../lib/listingOptions'
import { DHAKA_AREAS, check, rules } from '../../lib/validators'

const DIET_NEEDS = [
  { key: 'vegetarian', label: 'Vegetarian' },
  { key: 'halal', label: 'Halal' },
]

function profileValues(user) {
  return {
    name: user.name,
    phone: user.phone,
    area: user.area || '',
    dietaryPreferences: { ...user.dietaryPreferences, allergens: [...user.dietaryPreferences.allergens] },
  }
}

// M2.4: the customer's details and dietary needs.
function ProfileForm() {
  const { user, refresh } = useAuth()
  const [values, setValues] = useState(() => profileValues(user))
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const prefs = values.dietaryPreferences

  function change(patch) {
    setValues((current) => ({ ...current, ...patch }))
    setSaved(false)
  }

  function changePrefs(patch) {
    change({ dietaryPreferences: { ...prefs, ...patch } })
  }

  async function save(event) {
    event.preventDefault()
    setError('')
    setSaved(false)
    const found = check(values, ['name', 'phone'])
    setErrors(found)
    if (Object.keys(found).length) return

    setBusy(true)
    try {
      await api('/api/customer/profile', { method: 'PUT', body: values })
      // Show what was stored (trimmed name, phone as 01XXXXXXXXX), not what was typed
      setValues(profileValues(await refresh()))
      setSaved(true)
    } catch (err) {
      setError(err.message)
      setErrors(err.fields || {})
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <form onSubmit={save} noValidate className="space-y-6">
        <div>
          <h2 className="text-title">Your details:</h2>
          <p className="mt-1 text-small text-muted">Email: {user.email}</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="name" label="Name" value={values.name} onChange={(e) => change({ name: e.target.value })} error={errors.name} autoComplete="name" />
          <Field id="phone" label="Phone number" value={values.phone} onChange={(e) => change({ phone: e.target.value })} error={errors.phone} inputMode="tel" autoComplete="tel" />
          <Field id="area" label="Area" list="profile-area-options" value={values.area} onChange={(e) => change({ area: e.target.value })} error={errors.area} placeholder="e.g. Dhanmondi" />
          <datalist id="profile-area-options">
            {DHAKA_AREAS.map((a) => <option key={a} value={a} />)}
          </datalist>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-label">Dietary needs</legend>
          <div className="flex flex-wrap gap-2">
            {DIET_NEEDS.map(({ key, label }) => (
              <Chip key={key} active={prefs[key]} aria-pressed={prefs[key]} onClick={() => changePrefs({ [key]: !prefs[key] })}>
                {label}
              </Chip>
            ))}
          </div>
          <p className="text-small text-muted">Food that fits all your needs is tagged “Good match”.</p>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-label">Allergies</legend>
          <div className="flex flex-wrap gap-2">
            {ALLERGENS.map((allergen) => (
              <Chip
                key={allergen.value}
                active={prefs.allergens.includes(allergen.value)}
                aria-pressed={prefs.allergens.includes(allergen.value)}
                onClick={() => changePrefs({ allergens: toggleValue(prefs.allergens, allergen.value) })}
              >
                {allergen.label}
              </Chip>
            ))}
          </div>
          <p className="text-small text-muted">You’ll see a warning before reserving food that contains one of these.</p>
        </fieldset>

        <Alert>{error}</Alert>
        {saved && <Alert tone="success">Profile saved.</Alert>}
        <Button type="submit" loading={busy}>Save profile</Button>
      </form>
    </Card>
  )
}

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirmPassword: '' }

function PasswordForm() {
  const [values, setValues] = useState(EMPTY_PASSWORDS)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  function change(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
    setSaved(false)
  }

  async function save(event) {
    event.preventDefault()
    setError('')
    setSaved(false)
    const found = {}
    if (!values.currentPassword) found.currentPassword = 'Enter your current password'
    const weak = rules.password(values.newPassword)
    if (weak) found.newPassword = weak
    if (values.confirmPassword !== values.newPassword) found.confirmPassword = 'The two new passwords don’t match'
    setErrors(found)
    if (Object.keys(found).length) return

    setBusy(true)
    try {
      await api('/api/customer/password', {
        method: 'PUT',
        body: { currentPassword: values.currentPassword, newPassword: values.newPassword },
      })
      setValues(EMPTY_PASSWORDS)
      setSaved(true)
    } catch (err) {
      setError(err.message)
      setErrors(err.fields || {})
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <form onSubmit={save} noValidate className="space-y-6">
        <h2 className="text-title">Change password:</h2>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field id="currentPassword" label="Current password" type="password" autoComplete="current-password" value={values.currentPassword} onChange={change} error={errors.currentPassword} />
          <Field id="newPassword" label="New password" type="password" autoComplete="new-password" value={values.newPassword} onChange={change} error={errors.newPassword} hint="At least 8 characters" />
          <Field id="confirmPassword" label="Repeat new password" type="password" autoComplete="new-password" value={values.confirmPassword} onChange={change} error={errors.confirmPassword} />
        </div>
        <Alert>{error}</Alert>
        {saved && <Alert tone="success">Password changed. Use the new one next time you log in.</Alert>}
        <Button type="submit" loading={busy}>Change password</Button>
      </form>
    </Card>
  )
}

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`
}

// What is saved now (from the session, so it changes only after "Save profile").
// Blue = channels (how to reach you), olive = condition (what you can eat).
function ProfileSummary({ user }) {
  const prefs = user.dietaryPreferences
  const needs = DIET_NEEDS.filter(({ key }) => prefs[key]).map(({ label }) => label)
  const allergies = allergenLabels(prefs.allergens)
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <StatCard
        tone="blue"
        title="Contact:"
        stats={[
          { label: 'Phone', value: user.phone },
          { label: 'Area', value: user.area || 'Not set' },
        ]}
      />
      <StatCard
        tone="olive"
        title="Dietary needs:"
        stats={[
          { label: 'Needs', value: needs.length ? needs.join(', ') : 'None' },
          { label: 'Allergies', value: allergies.length },
        ]}
      >
        {allergies.length > 0 && `Avoiding ${allergies.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`}
      </StatCard>
    </div>
  )
}

export default function CustomerProfile() {
  const { user } = useAuth()
  const [emailReminders, setEmailReminders] = useState(true)
  const [reminderError, setReminderError] = useState('')    //Change the preference control or its help text
  const [reminderSaved, setReminderSaved] = useState(false)
  useEffect(() => {
    api('/api/customer/notifications/preferences').then((data) => setEmailReminders(data.emailRemindersEnabled)).catch((error) => setReminderError(error.message))
  }, [])
  async function saveReminderPreference(event) {
    event.preventDefault()
    setReminderError('')
    setReminderSaved(false)
    try {
      const data = await api('/api/customer/notifications/preferences', { method: 'PATCH', body: { enabled: emailReminders } })
      setEmailReminders(data.emailRemindersEnabled)
      setReminderSaved(true)
    } catch (error) { setReminderError(error.message) }
  }
  const prefs = user.dietaryPreferences
  const needCount = DIET_NEEDS.filter(({ key }) => prefs[key]).length
  const saved = [
    needCount && plural(needCount, 'dietary need', 'dietary needs'),
    prefs.allergens.length && plural(prefs.allergens.length, 'allergy', 'allergies'),
  ].filter(Boolean)

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-display">Hi, {user.name.split(' ')[0]}</h1>
      <p className="mt-1 text-body text-muted">
        {saved.length
          ? `${saved.join(' and ')} saved. Food that fits your needs is tagged “Good match”.`
          : 'No dietary needs saved yet. Add them below to see food that suits you.'}
      </p>
      <div className="mt-8 space-y-3">
        <ProfileSummary user={user} />
        <Card>
          <form onSubmit={saveReminderPreference} className="space-y-3">
            <div><h2 className="text-title">Pickup email reminders</h2><p className="mt-1 text-small text-muted">Get an email about one hour before each upcoming pickup. Reminders appear in your notification inbox too.</p></div>
            <label className="flex items-center gap-3 text-body"><input type="checkbox" checked={emailReminders} onChange={(event) => { setEmailReminders(event.target.checked); setReminderSaved(false) }} className="size-4 accent-ink" />Send pickup reminders to {user.email}</label>
            <Alert>{reminderError}</Alert>
            {reminderSaved && <Alert tone="success">Reminder preference saved.</Alert>}
            <Button type="submit">Save reminder preference</Button>
          </form>
        </Card>
        <ProfileForm />
        <PasswordForm />
      </div>
    </div>
  )
}
