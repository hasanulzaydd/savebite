import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { homePathFor } from '../lib/roles'

const ROLE_LABEL = { customer: 'Customer', partner: 'Food Partner', admin: 'Admin' }

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const linkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-700' : 'text-stone-600 hover:text-stone-900'}`

  return (
    <header className="border-b border-stone-200 bg-white/90 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link to={user ? homePathFor(user) : '/'} className="flex items-center gap-2 text-lg font-bold text-stone-900">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-white">S</span>
          SaveBite
        </Link>

        {user ? (
          <div className="flex items-center gap-2 sm:gap-4">
            <NavLink to={homePathFor(user)} className={linkClass} end>
              Dashboard
            </NavLink>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-stone-900">{user.name}</p>
              <p className="text-xs text-stone-500">{ROLE_LABEL[user.role]}</p>
            </div>
            <button
              onClick={() => {
                logout()
                navigate('/login')
              }}
              className="rounded-lg border border-stone-300 px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Log out
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1 sm:gap-2">
            <NavLink to="/login" className={linkClass}>
              Log in
            </NavLink>
            <Link to="/register" className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700">
              Sign up
            </Link>
          </div>
        )}
      </nav>
    </header>
  )
}
