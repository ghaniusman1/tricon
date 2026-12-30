import { createContext, useContext, useEffect, useState } from 'react'
import { login, register, getMe, logout as apiLogout, getToken, setToken, clearToken } from '../api/index.js'

const AuthContext = createContext(null)
export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // Restore session from stored token on mount
  useEffect(() => {
    const token = getToken()
    if (token) {
      getMe()
        .then((u) => setUser(u))
        .catch(() => { clearToken(); setUser(null) })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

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
