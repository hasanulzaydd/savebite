//Email-bell FE (SK)
//Change inbox messages or the preview button
import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Card } from '../../components/ui'
import Icon from '../../components/Icon'
import { api } from '../../lib/api'
import { useAuth } from '../../context/AuthContext'

function formatDate(value) {
  return new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

export default function EmailInbox() {
  const { user } = useAuth()
  const isCustomer = user?.role === 'customer'
  const inboxPath = isCustomer ? '/api/customer/notifications/emails' : '/api/notifications/emails'
  const [messages, setMessages] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const selected = messages.find((message) => message.id === selectedId) || messages[0]

  const refresh = useCallback(async () => {
    setError('')
    try {
      const data = await api(inboxPath)
      setMessages(data.messages)
      setSelectedId((current) => data.messages.some((message) => message.id === current)
        ? current
        : data.messages[0]?.id || '')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [inboxPath])

  useEffect(() => { refresh() }, [refresh])

  async function createPreview() {
    setSending(true)
    setError('')
    setNotice('')
    try {
      const data = await api('/api/customer/notifications/emails/test', { method: 'POST', body: {} })
      setNotice(data.message)
      window.dispatchEvent(new Event('savebite:notifications-refresh'))
      await refresh()
      if (data.email?.id) setSelectedId(String(data.email.id))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 pt-16 pb-10 lg:pt-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-small font-medium uppercase tracking-wide text-muted">SaveBite messages</p>
          <h1 className="mt-1 text-heading">Email inbox</h1>
          <p className="mt-1 text-body text-muted">Reservation and pickup email messages saved for your account.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={refresh} disabled={loading || sending}>Refresh</Button>
          {isCustomer && <Button onClick={createPreview} loading={sending}>Simulate reminder</Button>}
        </div>
      </div>

      <Alert tone="info">Simulation inbox: messages are saved here for preview. No email is sent to your mailbox.</Alert>
      <Alert tone="success">{notice}</Alert>
      <Alert>{error}</Alert>

      <Card className="overflow-hidden !p-0">
        <div className="grid min-h-[32rem] lg:grid-cols-[17rem_minmax(0,1fr)]">
          <section aria-label="Email list" className="border-b border-line lg:border-r lg:border-b-0">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="text-label">Inbox</h2>
              <span className="rounded-full bg-blue px-2 py-0.5 text-small">{messages.length}</span>
            </div>
            {loading ? (
              <p className="p-4 text-small text-muted">Loading inbox…</p>
            ) : messages.length ? (
              <ul className="max-h-[32rem] overflow-y-auto">
                {messages.map((message) => (
                  <li key={message.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(message.id)}
                      aria-current={selected?.id === message.id ? 'true' : undefined}
                      className={`w-full border-b border-line px-4 py-3 text-left outline-none hover:bg-surface-sunken focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink ${selected?.id === message.id ? 'bg-blue/50' : ''}`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-label">SaveBite</span>
                        <time className="shrink-0 text-small text-muted">{formatDate(message.createdAt)}</time>
                      </span>
                      <span className="mt-1 block truncate text-small font-medium">{message.subject}</span>
                      <span className="mt-1 block truncate text-small text-muted">{message.text.split('\n').filter(Boolean)[2] || message.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-5 text-center">
                <Icon name="mail" size={28} className="mx-auto text-muted" />
                <p className="mt-3 text-label">Your inbox is empty</p>
                <p className="mt-1 text-small text-muted">Reserve food with a future pickup time to see a reminder here.</p>
              </div>
            )}
          </section>

          <section aria-label="Email preview" className="min-w-0">
            {selected ? (
              <>
                <div className="border-b border-line p-4 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-title">{selected.subject}</h2>
                      <p className="mt-2 text-small text-muted">From {selected.from} · To {selected.to}</p>
                    </div>
                    <span className="rounded-full bg-olive px-2.5 py-1 text-small font-medium">{selected.delivery === 'simulated' ? 'Simulated' : 'Sent'}</span>
                  </div>
                  <time className="mt-2 block text-small text-muted">{formatDate(selected.createdAt)}</time>
                </div>
                <div className="bg-surface-sunken p-3 sm:p-6">
                  <iframe
                    title={`Email preview: ${selected.subject}`}
                    srcDoc={selected.html}
                    sandbox=""
                    referrerPolicy="no-referrer"
                    className="h-[34rem] w-full rounded-md border-0 bg-surface"
                  />
                </div>
              </>
            ) : (
              <div className="grid min-h-[32rem] place-items-center p-8 text-center">
                <div>
                  <Icon name="mail" size={36} className="mx-auto text-muted" />
                  <h2 className="mt-3 text-title">Select an email</h2>
                  <p className="mt-1 max-w-sm text-small text-muted">Reminder previews appear here, just like messages in an email client.</p>
                </div>
              </div>
            )}
          </section>
        </div>
      </Card>
    </div>
  )
}
