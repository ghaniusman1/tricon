// Single place that talks to the backend.
//
// TODAY  : every function in api/index.js answers from local mock data (after a short fake delay).
// LATER  : set VITE_API_URL (e.g. https://localhost:7001/api) and swap the mock bodies for `http(...)` calls.
//          Pages and components never change — they only call the functions exported by api/index.js.

export const API_URL = import.meta.env.VITE_API_URL || ''

// fake network latency so loading states are visible during development
export const MOCK_DELAY = 150
export const mock = (value) => new Promise((resolve) => setTimeout(() => resolve(value), MOCK_DELAY))
export const mockFail = (message) => new Promise((_, reject) => setTimeout(() => reject(new Error(message)), MOCK_DELAY))

// Ready for the .NET API: JSON in/out, throws Error(message) on a non-2xx answer.
// Add the auth token header here once login exists.
export async function http(path, { method = 'GET', body, params } = {}) {
  const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)) : ''
  const res = await fetch(`${API_URL}${path}${qs}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || `Request failed (${res.status})`)
  }
  return res.status === 204 ? null : res.json()
}
