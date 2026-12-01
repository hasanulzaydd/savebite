import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getToken, setToken, setUnauthorizedHandler } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [partner, setPartner] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(getToken()))
  const [notice, setNotice] = useState('')

  const clear = useCallback(() => {
    setToken(null)
    setUser(null)
    setPartner(null)
  }, [])

  const applySession = useCallback((data) => {
    if (data.token) setToken(data.token)
    setUser(data.user)
    setPartner(data.partner ?? null)
    setNotice('')
    return data.user
  }, [])

  useEffect(() => {
    setUnauthorizedHandler((message) => {
      clear()
      setNotice(message || 'Please log in again')
    })
  }, [clear])

  // Restore the session on page load
  useEffect(() => {
    if (!getToken()) return
    api('/api/auth/me')
      .then(applySession)
      .catch(() => clear())
      .finally(() => setLoading(false))
  }, [applySession, clear])

  const value = useMemo(
    () => ({
      user,
      partner,
      loading,
      notice,
      setPartner,
      login: (email, password) => api('/api/auth/login', { method: 'POST', body: { email, password } }).then(applySession),
      registerCustomer: (body) => api('/api/auth/register', { method: 'POST', body }).then(applySession),
      registerPartner: (body) => api('/api/auth/register/partner', { method: 'POST', body }).then(applySession),
      refresh: () => api('/api/auth/me').then(applySession),
      logout: clear,
    }),
    [user, partner, loading, notice, applySession, clear],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// The hook lives next to its provider on purpose.
// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
