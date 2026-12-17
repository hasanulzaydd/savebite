// M3.7 FoodBot: support desk for Plus members (their pickups, orders and account, how SaveBite works, food safety).
// The conversation lives in this page only and is sent with each question.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../lib/api'
import { Alert, Button, Card, Field, Spinner } from '../../components/ui'
import { buttonClass } from '../../components/buttonClass'

const EXAMPLES = [
  'When is my next pickup?',
  'What is my pickup code?',
  'How many reward points do I have?',
  'How do I reheat chicken curry safely?',
]

// design-system/components/ChatMessage
function ChatMessage({ from, name, children }) {
  const mine = from === 'user'
  return (
    <div className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
      {!mine && <p aria-hidden="true" className="mb-1 text-caption uppercase text-ink-soft">{name}</p>}
      <div className={`max-w-[80%] rounded-lg px-4 py-3 text-body whitespace-pre-wrap ${mine ? 'bg-ink text-on-ink' : 'bg-blue text-ink'}`}>
        <span className="sr-only">{mine ? 'You said: ' : `${name} said: `}</span>
        {children}
      </div>
    </div>
  )
}

function UpgradePrompt() {
  return (
    <Card className="mt-6 space-y-3">
      <h2 className="text-title">FoodBot is part of Plus:</h2>
      <p className="text-body text-muted">
        Plus members can ask FoodBot about their pickups and orders, their account and keeping food safe, any time of day.
      </p>
      <Link to="/customer/subscription" className={buttonClass('primary')}>See Plus plans</Link>
    </Card>
  )
}

export default function FoodBot() {
  const { user } = useAuth()
  const [messages, setMessages] = useState([]) // { role, content, safetyReminder? }
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [messages, busy])

  if (user.plan !== 'plus') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-heading">FoodBot</h1>
        <UpgradePrompt />
      </div>
    )
  }

  async function ask(text) {
    const content = text.trim()
    if (busy || !content) return
    // Keep the last 19 turns so the request stays within the 20-message limit.
    const next = [...messages, { role: 'user', content }]
    setMessages(next)
    setQuestion('')
    setBusy(true)
    setError('')
    try {
      const d = await api('/api/customer/foodbot', {
        method: 'POST',
        body: { messages: next.slice(-19).map(({ role, content }) => ({ role, content })) },
      })
      setMessages([...next, { role: 'assistant', content: d.reply, safetyReminder: d.safetyReminder }])
    } catch (err) {
      setMessages(messages)
      setQuestion(content)
      setError(err.fields?.messages || err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-heading">FoodBot</h1>
      <p className="mt-1 text-body text-muted">Ask about your pickups, your account or the food you rescued. Answers come in short steps.</p>

      <Card className="mt-6 space-y-5">
        <div role="log" aria-live="polite" aria-label="Conversation with FoodBot" className="space-y-3">
          {messages.length === 0 && (
            <div className="space-y-3">
              <ChatMessage from="assistant" name="FoodBot">
                Hello {user.name.split(' ')[0]}. Ask me about your next pickup, your account or how to keep your food.
              </ChatMessage>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((example) => (
                  <button key={example} type="button" onClick={() => ask(example)}
                    className="rounded-full border-[1.5px] border-dashed border-frame px-3 py-1 text-small text-ink outline-none hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                    {example}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((message, index) => (
            <div key={index} className="space-y-2">
              <ChatMessage from={message.role} name="FoodBot">{message.content}</ChatMessage>
              {message.safetyReminder && <div className="max-w-[80%]"><Alert tone="warning">{message.safetyReminder}</Alert></div>}
            </div>
          ))}
          {busy && (
            <ChatMessage from="assistant" name="FoodBot">
              <span className="inline-flex items-center gap-2"><Spinner small /> Thinking…</span>
            </ChatMessage>
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={(e) => { e.preventDefault(); ask(question) }} className="space-y-3 border-t border-line pt-4">
          <Field id="question" as="textarea" rows={2} maxLength={1000} label="Your question"
            value={question} disabled={busy} onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(question) } }}
            hint="Press Enter to send, Shift + Enter for a new line." />
          <Alert>{error}</Alert>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" loading={busy} disabled={!question.trim()}>Ask</Button>
            {messages.length > 0 && <Button type="button" variant="ghost" disabled={busy} onClick={() => { setMessages([]); setError('') }}>New conversation</Button>}
          </div>
        </form>
      </Card>
      <p className="mt-3 text-small text-muted">FoodBot gives general food-safety guidance. If you feel unwell after eating, contact a doctor.</p>
    </div>
  )
}
