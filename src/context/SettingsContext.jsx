import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { http } from '../api/client.js'

const SettingsContext = createContext(null)

const CACHE_KEY = 'tricon-settings'

export const SettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY)
      return cached ? JSON.parse(cached)?.data ?? null : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(() => settings === null)
  const [error, setError] = useState(null)

  // Always fetch fresh settings from API (using localStorage only for instant initial paint)
  const loadSettings = useCallback(async () => {
    try {
      const data = await http('/settings')
      setSettings(data || {})
      localStorage.setItem(CACHE_KEY, JSON.stringify({ data: data || {}, timestamp: Date.now() }))
      return data
    } catch (e) {
      setError(e.message)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  useEffect(() => {
    const fav = settings?.['site.favicon_url']?.trim()
    let link = document.querySelector('link[rel="icon"]')
    if (!link) {
      link = document.createElement('link')
      link.setAttribute('rel', 'icon')
      document.head.appendChild(link)
    }
    link.setAttribute('href', fav || '/vite.svg')
  }, [settings?.['site.favicon_url']])

  const updateSetting = async (key, value, valueType = 'string', description = '') => {
    const res = await http(`/settings/${key}`, {
      method: 'PUT',
      body: { Value: value, ValueType: valueType, Description: description },
    })
    localStorage.removeItem(CACHE_KEY)
    await loadSettings()
    return res
  }

  const updateSettings = async (updates) => {
    const res = await http('/settings', {
      method: 'PUT',
      body: updates,
    })
    localStorage.removeItem(CACHE_KEY)
    await loadSettings()
    return res
  }

  const invalidateCache = useCallback(() => {
    localStorage.removeItem(CACHE_KEY)
    return loadSettings()
  }, [loadSettings])

  const get = useCallback((key, defaultValue = '') => {
    if (!settings) return defaultValue
    const val = settings[key]
    return val !== undefined && val !== null && val !== '' ? val : defaultValue
  }, [settings])

  const value = { settings, loading, error, updateSetting, updateSettings, invalidateCache, get }
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export const useSettings = () => {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used within a SettingsProvider')
  return ctx
}
