import { createContext, useContext, useEffect, useState } from 'react'
import { login, register, getMe, logout as apiLogout, getToken, clearToken } from '../api/index.js'

const AuthContext = createContext(null)
export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}

function getTokenExpiryMs(token) {
  try {
    if (!token || typeof token !== 'string') return null
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof payload?.exp === 'number' ? payload.exp * 1000 : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // Restore session from stored token on mount
  useEffect(() => {
    const token = getToken()
    if (token) {
      const expMs = getTokenExpiryMs(token)
      if (expMs !== null && expMs <= Date.now()) {
        clearToken()
        setUser(null)
        setLoading(false)
        return
      }
      getMe()
        .then((u) => setUser(u))
        .catch(() => { clearToken(); setUser(null) })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  // Auto-logout when the JWT session expires (default 1 hour, configurable in Settings)
  useEffect(() => {
    if (!user) return
    const expMs = getTokenExpiryMs(getToken())
    if (expMs === null) return
    const remaining = expMs - Date.now()
    if (remaining <= 0) {
      apiLogout()
      setUser(null)
      return
    }
    const timer = setTimeout(() => {
      apiLogout()
      setUser(null)
    }, Math.min(remaining, 2147483647))
    return () => clearTimeout(timer)
  }, [user])

  const doLogin = async (creds) => {
    const u = await login(creds)
    setUser({ name: u.name, email: u.email, role: u.role })
    return u
  }

  const doRegister = async (creds) => {
    const u = await register(creds)
    setUser({ name: u.name, email: u.email, role: u.role })
    return u
  }

  const doLogout = () => {
    apiLogout()
    setUser(null)
  }

  const isAdmin = user ? user.role === 'Admin' : false
  const isAuthenticated = !!user

  return (
    <AuthContext.Provider value={{ user, loading, isAuthenticated, isAdmin, login: doLogin, register: doRegister, logout: doLogout }}>
      {children}
    </AuthContext.Provider>
  )
}
