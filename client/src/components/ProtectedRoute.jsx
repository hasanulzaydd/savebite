import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { homePathFor } from '../lib/roles'
import Spinner from './Spinner'

// Only lets through logged-in users whose role is in `roles` (any role if omitted).
export function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Spinner full />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) return <Navigate to={homePathFor(user)} replace />
  return <Outlet />
}

// Login / register pages: send logged-in users to their dashboard instead.
export function GuestRoute() {
  const { user, loading } = useAuth()
  if (loading) return <Spinner full />
  if (user) return <Navigate to={homePathFor(user)} replace />
  return <Outlet />
}

export function DashboardRedirect() {
  const { user, loading } = useAuth()
  if (loading) return <Spinner full />
  return <Navigate to={homePathFor(user)} replace />
}
