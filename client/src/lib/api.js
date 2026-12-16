const BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '')
const TOKEN_KEY = 'savebite_token'

export class ApiError extends Error {
  constructor(status, message, fields = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // storage unavailable (private mode); the session just won't survive a reload
  }
}

// Called when the server says the session is no longer valid
let onUnauthorized = () => {}
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn
}

export async function api(path, { method = 'GET', body, responseType = 'json' } = {}) {
  const token = getToken()
  let res
  try {
    res = await fetch(BASE_URL + path, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.')
  }

  if (res.ok && responseType === 'blob') return res.blob()
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if ((res.status === 401 || (res.status === 403 && /blocked/i.test(data.message))) && token) {
      onUnauthorized(data.message)
    }
    throw new ApiError(res.status, data.message || 'Request failed', data.fields)
  }
  return data
}
