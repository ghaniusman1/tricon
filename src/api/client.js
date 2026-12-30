// Single place that talks to the backend.
//
// All api/index.js functions call `http(...)` against the configured VITE_API_URL.
// Pages and components never change — they only call the functions exported by api/index.js.

export const API_URL = import.meta.env.VITE_API_URL || ''

// fake network latency so loading states are visible during development
export const MOCK_DELAY = 150
export const mock = (value) => new Promise((resolve) => setTimeout(() => resolve(value), MOCK_DELAY))
export const mockFail = (message) => new Promise((_, reject) => setTimeout(() => reject(new Error(message)), MOCK_DELAY))

const TOKEN_KEY = 'tricon-token'

// Ready for the .NET API: JSON in/out, throws Error(message) on a non-2xx answer.
// Adds the auth token header (Bearer JWT) once login exists.
// When `body` is a FormData (multipart upload), Content-Type is left unset so the
// browser supplies the correct multipart boundary.
export async function http(path, { method = 'GET', body, params } = {}) {
  const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)) : ''
  const token = localStorage.getItem(TOKEN_KEY)
  const headers = {}
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const base = API_URL || '/api'
  const res = await fetch(`${base}${path}${qs}`, {
    method,
    headers,
    body,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    // Only treat 401 as "session expired" for protected routes, not auth endpoints
    if (res.status === 401 && !path.startsWith('/auth/')) {
      localStorage.removeItem(TOKEN_KEY)
      throw new Error('Session expired. Please sign in again.')
    }
    throw new Error(err.message || `Request failed (${res.status})`)
  }
  return res.status === 204 ? null : res.json()
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}
