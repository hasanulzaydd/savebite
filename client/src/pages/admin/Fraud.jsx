import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { Alert, Chip, EmptyState, ListRow } from '../../components/ui'
import { BlockAccount } from '../../components/AccountReview'
import Spinner from '../../components/Spinner'

const TABS = [
  { key: 'open', label: 'To review' },
  { key: 'blocked', label: 'Blocked' },
  { key: 'dismissed', label: 'Dismissed' },
  { key: 'accounts', label: 'Blocked accounts' },
]

function FlagList({ flags, status }) {
  if (!flags.length) return <EmptyState>{status === 'open' ? 'No accounts to review.' : `No ${status} flags.`}</EmptyState>
  return (
    <ul className="space-y-2">
      {flags.map((flag) => (
        <li key={flag.id}>
          <ListRow
            to={`/admin/fraud/${flag.id}`}
            icon="alert"
            tone="olive"
            title={flag.user?.name ?? 'Deleted account'}
            subtitle={<>{flag.summary}<br />{flag.user?.email}</>}
            aside={
              <>
                <span className="block">Flagged {formatDate(flag.createdAt)}</span>
                {flag.reviewedAt && <span className="block">Reviewed {formatDate(flag.reviewedAt)}</span>}
              </>
            }
          />
        </li>
      ))}
    </ul>
  )
}

function BlockedAccounts({ users, onUnblocked }) {
  if (!users.length) return <EmptyState>No blocked accounts.</EmptyState>
  return (
    <ul className="space-y-2">
      {users.map((user) => (
        <li key={user.id} className="space-y-3 rounded-md bg-surface-sunken px-4 py-3">
          <div>
            <p className="text-label text-ink">{user.name} <span className="text-small font-normal text-muted capitalize">· {user.role}</span></p>
            <p className="text-small text-muted">{user.email} · Blocked {formatDate(user.blockedAt)}</p>
          </div>
          <BlockAccount user={user} onChange={onUnblocked} />
        </li>
      ))}
    </ul>
  )
}

export default function Fraud() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'open'
  const [result, setResult] = useState({ loadedFor: null, flags: [], users: [], counts: {}, error: '' })
  const [notice, setNotice] = useState('')
  const loading = result.loadedFor !== tab

  useEffect(() => {
    let active = true
    const request = tab === 'accounts' ? api('/api/admin/blocked-users') : api(`/api/admin/fraud-flags?status=${tab}`)
    request
      .then((d) => active && setResult((r) => ({ flags: [], users: [], ...d, counts: d.counts ?? r.counts, loadedFor: tab, error: '' })))
      .catch((err) => active && setResult((r) => ({ ...r, flags: [], users: [], loadedFor: tab, error: err.message })))
    return () => {
      active = false
    }
  }, [tab])

  function unblocked(user) {
    setResult((r) => ({ ...r, users: r.users.filter((u) => u.id !== user.id) }))
    setNotice(`${user.name} can log in again.`)
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-heading">Fraud review</h1>
      <p className="mt-1 text-body text-muted">
        Customers are flagged automatically after repeated no-shows or cancellations. Review each one, then block the account or dismiss the flag.
      </p>

      <div role="tablist" aria-label="Flag status" className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Chip key={t.key} role="tab" aria-selected={t.key === tab} active={t.key === tab}
            onClick={() => { setParams({ tab: t.key }); setNotice('') }}>
            {t.label}{t.key !== 'accounts' && ` ${result.counts[t.key] ?? 0}`}
          </Chip>
        ))}
      </div>

      <div className="mt-6 space-y-2">
        <Alert>{loading ? '' : result.error}</Alert>
        <Alert tone="success">{notice}</Alert>
        {loading ? <Spinner full /> : tab === 'accounts'
          ? <BlockedAccounts users={result.users} onUnblocked={unblocked} />
          : <FlagList flags={result.flags} status={tab} />}
      </div>
    </div>
  )
}
