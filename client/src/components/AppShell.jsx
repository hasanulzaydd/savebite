//Email-bell FE (SK)

// Page frames from design-system/components/AppShell/README.md:
// the ink sidebar for signed-in users and a plain top bar for guests.

import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { homePathFor } from '../lib/roles'
import Icon from './Icon'
import { IconButton } from './ui'
import { buttonClass } from './buttonClass'
import { api } from '../lib/api'

// Roles with the notification bell: customers and partners (M3.5) and admins, for fraud flags (M3.4)
const HAS_BELL = ['customer', 'partner', 'admin']

const ROLE_LABEL = { customer: 'Customer', partner: 'Food Partner', admin: 'Admin' }

// Only pages that exist for each role.
const NAV = {
  customer: [
    { to: '/customer', label: 'Home', icon: 'grid', end: true },
    { to: '/customer/search', label: 'Search food', icon: 'search' },
    { to: '/customer/shops', label: 'Shops & Restaurants', icon: 'store' },
    { to: '/customer/orders', label: 'Your orders', icon: 'doc' },
    { to: '/messages', label: 'Messages', icon: 'chat' },
    { to: '/customer/email', label: 'Email inbox', icon: 'mail' },
    { to: '/customer/impact', label: 'My Impact', icon: 'utensils' },
    { to: '/customer/rewards', label: 'Reward points', icon: 'bookmark' },
    { to: '/customer/subscription', label: 'Subscription', icon: 'bookmark' },
    { to: '/customer/foodbot', label: 'FoodBot', icon: 'chat' },
    { to: '/customer/quality-reports', label: 'Quality reports', icon: 'doc' },
    { to: '/customer/reviews', label: 'Reviews', icon: 'doc' },
    { to: '/customer/profile', label: 'Profile', icon: 'user' },
  ],
  partner: [
    { to: '/partner', label: 'Dashboard', icon: 'grid', end: true },
    { to: '/partner/orders', label: 'Orders', icon: 'doc', end: true },
    { to: '/partner/email', label: 'Email inbox', icon: 'mail', end: true },
    { to: '/partner/listings', label: 'Food listings', icon: 'store', end: true },
    { to: '/partner/quality-reports', label: 'Quality reports', icon: 'doc', end: true },
    { to: '/partner/reviews', label: 'Reviews', icon: 'doc', end: true },
    { to: '/partner/analytics', label: 'Analytics', icon: 'grid', end: true },
    { to: '/partner/profile', label: 'Business profile', icon: 'store', end: true },
    { to: '/partner/history', label: 'Listing history', icon: 'doc', end: true },
    { to: '/messages', label: 'Messages', icon: 'chat' },
  ],
  admin: [
    { to: '/admin', label: 'Control panel', icon: 'grid', end: true },
    { to: '/admin/applications', label: 'Applications', icon: 'doc' },
    { to: '/admin/quality-reports', label: 'Disputes', icon: 'doc' },
    { to: '/admin/suspended-partners', label: 'Suspended businesses', icon: 'store' },
    { to: '/admin/fraud', label: 'Fraud review', icon: 'alert' },
    { to: '/admin/analytics', label: 'Business Analytics', icon: 'grid' },
    { to: '/admin/map', label: 'Partner map', icon: 'store' },
    { to: '/messages', label: 'Messages', icon: 'chat' },
  ],
}

function navClass(active) {
  return `relative flex w-full items-center gap-3 rounded-sm px-4 py-2 text-small outline-none hover:text-pink-accent focus-visible:outline-2 focus-visible:outline-pink-accent ${
    active ? 'text-pink-accent before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-pink-accent' : 'text-on-ink'
  }`
}

// On wide screens a solid ink sidebar; as the phone menu sheet (onClose given) it is dark glass.
function Sidebar({ onClose }) {
  const { user, partner, logout } = useAuth()
  const navigate = useNavigate()
  const navItems = user.role === 'partner' && partner?.approvalStatus !== 'approved'
    ? NAV.partner.slice(0, 1)
    : NAV[user.role]

  return (
    <nav aria-label="Main" className={`flex h-full flex-col overflow-y-auto rounded-lg p-3 ${onClose ? 'glass-dark' : 'bg-ink'}`}>
      <div className="flex items-center justify-between gap-2 py-2 pr-1 pl-4">
        <Link to={homePathFor(user)} onClick={onClose} className="text-title text-on-ink outline-none focus-visible:outline-2 focus-visible:outline-pink-accent">
          SaveBite
        </Link>
        {onClose && <IconButton icon="close" label="Close menu" variant="on-ink" onClick={onClose} autoFocus />}
      </div>

      <ul className="mt-6 space-y-1">
        {navItems.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} end={item.end} onClick={onClose} className={({ isActive }) => navClass(isActive)}>
              <Icon name={item.icon} size={18} />
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>

      <div className="mt-auto space-y-2 pt-4">
        <div className="px-4">
          <p className="truncate text-small text-on-ink">{user.name}</p>
          <p className="text-small text-on-ink-muted">{ROLE_LABEL[user.role]}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            logout()
            navigate('/login')
          }}
          className={navClass(false)}
        >
          <Icon name="logout" size={18} />
          Log out
        </button>
      </div>
    </nav>
  )
}

export default function AppShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notificationError, setNotificationError] = useState('')
  const refreshNotifications = async () => {
    try {
      const data = await api('/api/notifications')
      setNotifications(data.notifications)
      setUnreadCount(data.unreadCount)
      setNotificationError('')
    } catch (error) { setNotificationError(error.message) }
  }
  useEffect(() => {
    if (!HAS_BELL.includes(user.role)) return
    refreshNotifications()
    const timer = window.setInterval(refreshNotifications, 60_000)
    window.addEventListener('savebite:notifications-refresh', refreshNotifications)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('savebite:notifications-refresh', refreshNotifications)
    }
  }, [user.role])
  async function markRead(notification) {
    if (notification.readAt) return
    try {
      await api(`/api/notifications/${notification.id}/read`, { method: 'PATCH' })
      await refreshNotifications()
    } catch (error) { setNotificationError(error.message) }
  }
  const closeMenu = () => setMenuOpen(false)

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="sticky top-3 m-3 hidden h-[calc(100dvh-24px)] w-48 shrink-0 lg:block">
        <Sidebar />
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-transparent px-4 py-3 lg:fixed lg:top-4 lg:right-4 lg:z-40 lg:w-auto lg:justify-end lg:p-0">
        <Link to={homePathFor(user)} className="text-title text-ink lg:hidden">
          SaveBite
        </Link>
        <div className="flex items-center gap-2">
          {HAS_BELL.includes(user.role) && <div className="relative">
            <IconButton icon="bell" label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} aria-expanded={noticeOpen} onClick={() => { setNoticeOpen((open) => !open); refreshNotifications() }} />
            {unreadCount > 0 && <span className="pointer-events-none absolute -top-1 -right-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-pink-accent px-1 text-small font-semibold text-ink">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            {noticeOpen && <section className="absolute top-12 right-0 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-lg border-[1.5px] border-frame bg-surface p-4" aria-label="Notifications">
              <div className="flex items-center justify-between gap-3"><h2 className="text-label">Notifications</h2>{unreadCount > 0 && <button className="text-small underline" onClick={async () => { await api('/api/notifications/read-all', { method: 'PATCH' }); await refreshNotifications() }}>Mark all read</button>}</div>
              {notificationError && <p role="alert" className="mt-2 text-small text-pink-accent">{notificationError}</p>}
              <ul className="mt-3 max-h-80 space-y-2 overflow-auto">{notifications.length ? notifications.map((item) => <li key={item.id} className={`rounded-md p-3 ${item.readAt ? 'bg-surface-sunken' : 'bg-blue'}`}><Link to={item.href} onClick={() => { markRead(item); setNoticeOpen(false) }} className="block"><p className="text-label">{item.title}</p><p className="mt-1 text-small">{item.message}</p><time className="mt-1 block text-small text-muted">{new Date(item.createdAt).toLocaleString()}</time></Link></li>) : <li className="py-4 text-small text-muted">You’re all caught up.</li>}</ul>
              {user.role === 'customer' && <p className="mt-3 border-t border-line pt-3 text-small text-muted">Pickup reminders are managed in <Link to="/customer/profile" onClick={() => setNoticeOpen(false)} className="underline">Profile</Link>. View email previews in your <Link to="/customer/email" onClick={() => setNoticeOpen(false)} className="underline">Email inbox</Link>.</p>}
            </section>}
          </div>}
          <button
            type="button"
            onClick={() => {
              logout()
              navigate('/login', { replace: true })
            }}
            className={buttonClass('primary', 'px-4')}
          >
            <Icon name="logout" size={18} />
            Log out
          </button>
          <IconButton
            icon="menu"
            label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen(true)}
            className="lg:hidden"
          />
        </div>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={closeMenu} aria-hidden="true" />
          <div id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu" className="absolute inset-y-3 left-3 w-60">
            <Sidebar onClose={closeMenu} />
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  )
}

export function GuestLayout() {
  const { user } = useAuth()
  return (
    <>
      <header className="glass sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4">
          <Link to="/" className="text-title text-ink">
            SaveBite
          </Link>
          <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
            {user ? (
              <Link to={homePathFor(user)} className={buttonClass('primary', 'px-5')}>
                Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className={buttonClass('ghost', 'px-4')}>
                  Log in
                </Link>
                <Link to="/register" className={buttonClass('primary', 'px-5')}>
                  Sign up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  )
}
