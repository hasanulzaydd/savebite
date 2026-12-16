import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Button, Card, EmptyState } from '../../components/ui'
import { api } from '../../lib/api'
import { useAuth } from '../../context/AuthContext'

function formatMoney(value) {
  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency: 'BDT',
    maximumFractionDigits: 2,
  }).format(value)
}

function formatDate(value) {
  if (!value) return '—'

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export default function CustomerSubscription() {
  const { refresh } = useAuth()
  const [plans, setPlans] = useState(null)
  const [membership, setMembership] = useState(null)
  const [history, setHistory] = useState([])
  const [paymentMode, setPaymentMode] = useState('')
  const [billingCycle, setBillingCycle] = useState('monthly')
  const initialized = useRef(false)
  const [checking, setChecking] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    return ['success', 'failure', 'cancel'].includes(params.get('status'))
      ? params.get('paymentId') || ''
      : ''
  })

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadSubscription = useCallback(() => {
    return Promise.all([
      api('/api/subscriptions/plans'),
      api('/api/subscriptions/me'),
      api('/api/subscriptions/history'),
    ])
      .then(([planData, membershipData, historyData]) => {
        setPlans(planData.plans)
        setPaymentMode(planData.paymentMode)
        setMembership(membershipData)
        setHistory(historyData.payments)
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const verifyPayment = useCallback((paymentId, status) => {
    return api('/api/subscriptions/execute', {
      method: 'POST',
      body: { paymentId, status },
    })
      .then(result => {
        if (result.status !== 'successful') {
          setError(result.message)
          return
        }
        setNotice(result.message)
        return refresh().catch(() => setError('Payment verified. Reload to refresh your membership.'))
      })
      .catch(err => setError(err.message))
      .finally(loadSubscription)
      .finally(() => setChecking(''))
  }, [loadSubscription, refresh])

  useEffect(() => {
    // React Strict Mode can run this effect twice for the same return.
    if (initialized.current) return
    initialized.current = true
    const url = new URL(window.location.href)
    const paymentId = url.searchParams.get('paymentId')
    const status = url.searchParams.get('status')
    if (paymentId && ['success', 'failure', 'cancel'].includes(status)) {
      url.searchParams.delete('paymentId')
      url.searchParams.delete('status')
      window.history.replaceState(window.history.state, '', url)
      void verifyPayment(paymentId, status)
    } else {
      void loadSubscription()
    }
  }, [loadSubscription, verifyPayment])

  function checkPayment(paymentId) {
    setChecking(paymentId)
    setError('')
    setNotice('')
    void verifyPayment(paymentId, 'check')
  }

  async function startPayment() {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const result = await api('/api/subscriptions/create', {
        method: 'POST',
        body: { billingCycle },
      })
      window.location.assign(result.checkoutUrl)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const busy = saving || Boolean(checking)
  const selectedPrice = plans
    ? billingCycle === 'monthly'
      ? plans.plus.monthlyPrice
      : plans.plus.yearlyPrice
    : 0

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 pb-24">
      <header>
        <h1 className="text-display">Subscription plans</h1>
        <p className="mt-1 text-body text-muted">
          Choose the SaveBite membership that suits you.
        </p>
      </header>

      <Alert>{error}</Alert>
      <Alert tone="success">{notice}</Alert>

      {loading ? (
        <p className="text-body text-muted">
          {checking ? 'Checking your bKash payment…' : 'Loading subscription details…'}
        </p>
      ) : plans && membership && (
        <>
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-heading">Your membership</h2>

              <span className="rounded-full bg-olive px-4 py-1 text-label capitalize text-ink">
                {membership.plan}
              </span>
            </div>

            {membership.activePlus ? (
              <>
                <p className="text-body">
                  Your Plus membership is active.
                </p>

                <p className="text-small text-muted capitalize">
                  Billing cycle: {membership.subscription.billingCycle}
                </p>

                <p className="text-small text-muted">
                  Expires: {formatDate(membership.subscription.expiresAt)}
                </p>
              </>
            ) : (
              <p className="text-body text-muted">
                You are currently using the Free plan.
              </p>
            )}
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="space-y-5">
              <div>
                <h2 className="text-heading">SaveBite Free</h2>
                <p className="mt-2 text-display">
                  {formatMoney(plans.free.price)}
                </p>
                <p className="text-small text-muted">
                  No subscription required
                </p>
              </div>

              <ul className="list-disc space-y-3 pl-5 text-body">
                <li>Browse and reserve discounted food</li>
                <li>Pay at pickup</li>
                <li>
                  {formatMoney(plans.free.serviceFee)} service fee per order
                </li>
                <li>Standard listing access</li>
                <li>No FoodBot access</li>
                <li>No reward point earning</li>
              </ul>

              {!membership.activePlus && (
                <Alert tone="info">Your current plan</Alert>
              )}
            </Card>

            <Card className="space-y-5">
              <div>
                <h2 className="text-heading">SaveBite Plus</h2>

                <p className="mt-2 text-display">
                  {formatMoney(selectedPrice)}
                </p>

                <p className="text-small text-muted">
                  Per {billingCycle === 'monthly' ? 'month' : 'year'}
                </p>
              </div>

              <ul className="list-disc space-y-3 pl-5 text-body">
                <li>All Free plan benefits</li>
                <li>No service fees</li>
                <li>
                  {plans.plus.earlyAccessMinutes}-minute early access
                </li>
                <li>FoodBot access</li>
                <li>Earn reward points</li>
              </ul>

              <div className="space-y-3">
                <h3 className="text-label">Choose billing cycle</h3>

                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-3">
                  <input
                    type="radio"
                    name="billingCycle"
                    value="monthly"
                    checked={billingCycle === 'monthly'}
                    onChange={() => setBillingCycle('monthly')}
                    disabled={busy}
                  />
                  <span>
                    Monthly — {formatMoney(plans.plus.monthlyPrice)}
                  </span>
                </label>

                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-3">
                  <input
                    type="radio"
                    name="billingCycle"
                    value="yearly"
                    checked={billingCycle === 'yearly'}
                    onChange={() => setBillingCycle('yearly')}
                    disabled={busy}
                  />
                  <span>
                    Yearly — {formatMoney(plans.plus.yearlyPrice)}
                  </span>
                </label>
              </div>

              <Button
                onClick={startPayment}
                loading={saving}
                disabled={busy || paymentMode !== 'sandbox'}
              >
                {membership.activePlus ? 'Renew Plus' : 'Upgrade to Plus'}
              </Button>

              <p className="text-small text-muted">
                {paymentMode === 'sandbox'
                  ? 'Continue to bKash Sandbox. Use test details only. No real money will be charged.'
                  : 'bKash Sandbox checkout is currently unavailable.'}
              </p>
            </Card>
          </div>

          <section className="space-y-3">
            <h2 className="text-heading">Payment history</h2>

            {history.length === 0 ? (
              <EmptyState>
                Your subscription payments will appear here.
              </EmptyState>
            ) : (
              <Card className="divide-y divide-line p-0">
                {history.map((entry) => (
                  <div
                    key={entry._id}
                    className="space-y-2 px-5 py-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-title capitalize">
                        {entry.billingCycle} subscription
                      </h3>

                      <span className="rounded-full bg-olive px-3 py-1 text-small capitalize text-ink">
                        {entry.status}
                      </span>
                    </div>

                    <p className="text-label">
                      {formatMoney(entry.amount)}
                    </p>

                    <p className="text-small text-muted">
                      bKash · {formatDate(entry.paidAt || entry.createdAt)}
                    </p>

                    {entry.status !== 'successful' && entry.paymentId &&
                      !entry.paymentId.startsWith('SIM-PAY-') && (
                        <Button
                          disabled={busy}
                          loading={checking === entry.paymentId}
                          onClick={() => checkPayment(entry.paymentId)}
                        >
                          Check payment status
                        </Button>
                      )}

                    {entry.transactionId && (
                      <p className="break-all text-small text-muted">
                        Transaction ID: {entry.transactionId}
                      </p>
                    )}

                    {entry.status === 'successful' && (
                      <p className="text-small text-muted">
                        Email receipt: {entry.receiptSent ? 'Sent' : 'Not sent'}
                      </p>
                    )}
                  </div>
                ))}
              </Card>
            )}
          </section>
        </>
      )}
    </div>
  )
}