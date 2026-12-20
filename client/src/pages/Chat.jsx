import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Button, EmptyState, Field } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'

const CONTACT_POLL_MS = 8000
const MESSAGE_POLL_MS = 4000

function ChatContactButton({ contact, selected, preview, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`w-full rounded-md px-3 py-3 text-left outline-none focus-visible:outline-2 focus-visible:outline-ink ${
        selected ? 'bg-pink' : 'bg-surface-sunken hover:bg-line'
      }`}
    >
      <span className="block text-label text-ink">{contact.name}</span>
      <span className="mt-1 block text-small text-muted">
        {contact.role === 'partner' ? 'Food partner' : contact.role === 'admin' ? 'SaveBite' : 'Customer'}{contact.detail ? ` · ${contact.detail}` : ''}
      </span>
      {preview && <span className="mt-1 block truncate text-small text-ink-soft">{preview}</span>}
    </button>
  )
}

export default function Chat() {
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const [contacts, setContacts] = useState([])
  const [conversations, setConversations] = useState([])
  const [selected, setSelected] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [contactsLoading, setContactsLoading] = useState(true)
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const bottomRef = useRef(null)
  const selectedIdRef = useRef(null)

  const loadConversations = useCallback(async () => {
    try {
      const result = await api('/api/chat/conversations')
      setConversations(result.conversations)
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [])

  const loadMessages = useCallback(async (contactId, quiet = false) => {
    if (!quiet) setMessagesLoading(true)
    try {
      const result = await api(`/api/chat/messages/${contactId}`)
      if (selectedIdRef.current === contactId) {
        setMessages(result.messages)
        setError('')
      }
    } catch (requestError) {
      if (selectedIdRef.current === contactId) setError(requestError.message)
    } finally {
      if (!quiet && selectedIdRef.current === contactId) setMessagesLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      api(`/api/chat/contacts?q=${encodeURIComponent(query)}`)
        .then((result) => {
          if (active) setContacts(result.contacts)
        })
        .catch((requestError) => {
          if (active) setError(requestError.message)
        })
        .finally(() => {
          if (active) setContactsLoading(false)
        })
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [query])

  useEffect(() => {
    const initialLoad = window.setTimeout(loadConversations, 0)
    const timer = window.setInterval(loadConversations, CONTACT_POLL_MS)
    return () => {
      window.clearTimeout(initialLoad)
      window.clearInterval(timer)
    }
  }, [loadConversations])

  useEffect(() => {
    if (!selected) {
      return undefined
    }
    let active = true
    api(`/api/chat/messages/${selected.id}`)
      .then((result) => {
        if (active) setMessages(result.messages)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setMessagesLoading(false)
      })
    const timer = window.setInterval(() => {
      if (active) void loadMessages(selected.id, true)
    }, MESSAGE_POLL_MS)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [loadMessages, selected])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'nearest' })
  }, [messages])

  async function sendMessage(event) {
    event.preventDefault()
    if (!selected || !draft.trim() || sending) return
    setSending(true)
    setError('')
    try {
      await api(`/api/chat/messages/${selected.id}`, {
        method: 'POST',
        body: { body: draft },
      })
      setDraft('')
      await Promise.all([loadMessages(selected.id, true), loadConversations()])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSending(false)
    }
  }

  function selectContact(contact) {
    selectedIdRef.current = contact.id
    setMessages([])
    setMessagesLoading(true)
    setError('')
    setSelected(contact)
  }

  const recentIds = new Set(conversations.map((conversation) => conversation.id))
  const visibleContacts = contacts.filter((contact) => !recentIds.has(contact.id))

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-8">
      <div>
        <h1 className="text-heading">Messages</h1>
        <p className="mt-1 text-body text-muted">
          {user.role === 'admin'
            ? 'Contact customers and food partners as SaveBite.'
            : 'Message customers and food partners about your orders and listings.'}
        </p>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="grid gap-4 lg:grid-cols-[minmax(17rem,0.8fr)_minmax(0,1.8fr)]">
        <aside className="space-y-4 rounded-lg border-[1.5px] border-frame bg-surface p-4">
          <Field
            id="chat-search"
            label="Search people"
            type="search"
            placeholder={user.role === 'partner' ? 'Search customers' : 'Search food partners'}
            value={query}
            onChange={(event) => {
              setContactsLoading(true)
              setQuery(event.target.value)
            }}
          />
          <section aria-labelledby="recent-chats-heading" className="space-y-2">
            <h2 id="recent-chats-heading" className="text-label">Recent conversations</h2>
            {conversations.length === 0 ? (
              <p className="text-small text-muted">No conversations yet.</p>
            ) : (
              <ul className="space-y-2">
                {conversations.map((contact) => (
                  <li key={contact.id}>
                    <ChatContactButton
                      contact={contact}
                      selected={selected?.id === contact.id}
                      preview={contact.lastMessage}
                      onClick={() => selectContact(contact)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="chat-contacts-heading" className="space-y-2">
            <h2 id="chat-contacts-heading" className="text-label">
              {query ? 'Search results' : user.role === 'partner' ? 'Customers' : 'Food partners and customers'}
            </h2>
            {contactsLoading ? (
              <p className="text-small text-muted" role="status">Searching contacts.</p>
            ) : visibleContacts.length === 0 ? (
              <p className="text-small text-muted">No matching contacts.</p>
            ) : (
              <ul className="max-h-[34rem] space-y-2 overflow-y-auto">
                {visibleContacts.map((contact) => (
                  <li key={contact.id}>
                    <ChatContactButton
                      contact={contact}
                      selected={selected?.id === contact.id}
                      onClick={() => selectContact(contact)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>

        <section aria-label="Conversation" className="flex min-h-[32rem] flex-col rounded-lg border-[1.5px] border-frame bg-surface p-4">
          {!selected ? (
            <div className="m-auto max-w-sm">
              <EmptyState>Choose a person or search for someone to start a conversation.</EmptyState>
            </div>
          ) : (
            <>
              <header className="border-b border-line pb-3">
                <h2 className="text-title">{selected.name}</h2>
                <p className="text-small text-muted">
                  {selected.role === 'partner' ? 'Food partner' : selected.role === 'admin' ? 'SaveBite' : 'Customer'}
                  {user.role === 'admin' && <span> · Your messages appear as SaveBite</span>}
                </p>
              </header>
              <div
                className="flex-1 space-y-3 overflow-y-auto py-4"
                aria-live="polite"
                aria-label="Messages"
              >
                {messagesLoading && messages.length === 0 ? (
                  <p className="text-small text-muted" role="status">Loading messages.</p>
                ) : messages.length === 0 ? (
                  <p className="text-small text-muted">Start the conversation with a message.</p>
                ) : messages.map((message) => {
                  const ownMessage = message.sender.id === user.id
                  return (
                    <div key={message.id} className={`flex ${ownMessage ? 'justify-end' : 'justify-start'}`}>
                      <article className={`max-w-[85%] rounded-md px-4 py-3 ${
                        ownMessage ? 'bg-ink text-on-ink' : 'bg-surface-sunken text-ink'
                      }`}>
                        <p className="mb-1 text-caption">{message.sender.name}</p>
                        <p className="whitespace-pre-wrap break-words text-body">{message.body}</p>
                        <time className={`mt-1 block text-caption ${ownMessage ? 'text-on-ink-muted' : 'text-muted'}`} dateTime={message.createdAt}>
                          {new Date(message.createdAt).toLocaleString()}
                        </time>
                      </article>
                    </div>
                  )
                })}
                <div ref={bottomRef} />
              </div>
              <form onSubmit={sendMessage} className="flex items-end gap-2 border-t border-line pt-3">
                <Field
                  id="chat-message"
                  label="Message"
                  as="textarea"
                  rows={2}
                  maxLength={2000}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Write a message"
                  className="min-h-12 resize-y"
                />
                <Button type="submit" loading={sending} disabled={!draft.trim()}>
                  Send
                </Button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
