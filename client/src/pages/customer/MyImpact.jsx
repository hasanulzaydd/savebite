import { useEffect, useState } from 'react'
import CustomerImpact from '../../components/CustomerImpact'
import { Alert, Button } from '../../components/ui'
import { api } from '../../lib/api'

export default function MyImpact() {
  const [impact, setImpact] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    api('/api/customer/analytics')
      .then(({ analytics }) => { if (active) setImpact(analytics) })
      .catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [attempt])

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 pb-24">
      <header>
        <h1 className="text-display">My Impact</h1>
        <p className="mt-1 text-body text-muted">Your orders, savings and rewards since joining SaveBite.</p>
      </header>

      {error ? (
        <div className="space-y-3">
          <Alert>{error}</Alert>
          <Button onClick={() => { setError(''); setAttempt(value => value + 1) }}>Try again</Button>
        </div>
      ) : !impact ? (
        <p role="status" className="text-body text-muted">Loading your impact…</p>
      ) : (
        <CustomerImpact impact={impact} />
      )}
    </div>
  )
}
