import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'

const ToastContext = createContext(null)
let nextId = 0

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([])
  const timersRef = useRef({})

  const addToast = useCallback((message, type = 'success', duration = 6000) => {
    const id = ++nextId
    setToasts((prev) => [...prev, { id, message, type, duration }])
    // Set timer directly to avoid StrictMode double-invoke issues
    timersRef.current[id] = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
      delete timersRef.current[id]
    }, duration)
    return id
  }, [])

  const removeToast = useCallback((id) => {
    const timer = timersRef.current[id]
    if (timer) {
      clearTimeout(timer)
      delete timersRef.current[id]
    }
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  // Cleanup stale timers on unmount
  useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach(clearTimeout)
      timersRef.current = {}
    }
  }, [])

  const showSuccess = useCallback((msg, dur) => addToast(msg, 'success', dur), [addToast])
  const showError = useCallback((msg, dur) => addToast(msg, 'error', dur), [addToast])
  const showInfo = useCallback((msg, dur) => addToast(msg, 'info', dur), [addToast])
  const showToast = useCallback((msg, type = 'success', dur) => addToast(msg, type, dur), [addToast])

  const value = { toasts, showToast, showSuccess, showError, showInfo, removeToast }
  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>
}

export const useToast = () => {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within a ToastProvider')
  return ctx
}
