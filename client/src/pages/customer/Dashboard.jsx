import { useAuth } from '../../context/AuthContext'
import { Card, EmptyState } from '../../components/ui'

export default function CustomerDashboard() {
  const { user } = useAuth()
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-display">Hi, {user.name.split(' ')[0]}</h1>
      <p className="mt-1 text-body text-muted">Find surplus meals near you and pick them up at a discount.</p>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        <Card>
          <p className="text-caption text-muted uppercase">Plan</p>
          <p className="mt-1 text-title capitalize">{user.plan}</p>
        </Card>
        <Card>
          <p className="text-caption text-muted uppercase">Email</p>
          <p className="mt-1 text-label break-all">{user.email}</p>
        </Card>
        <Card>
          <p className="text-caption text-muted uppercase">Phone</p>
          <p className="mt-1 text-label">{user.phone}</p>
        </Card>
      </div>

      <div className="mt-6">
        <EmptyState>Search, reservations and your impact will appear here.</EmptyState>
      </div>
    </div>
  )
}
