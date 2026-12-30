import { useEffect, useState } from 'react'
import { getCategories } from './api/index.js'

export function useCountdown(start) {
  const [s, setS] = useState(start)
  useEffect(() => {
    const t = setInterval(() => setS((v) => (v > 0 ? v - 1 : start)), 1000)
    return () => clearInterval(t)
  }, [start])
  const p = (n) => String(n).padStart(2, '0')
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map(p)
}

/**
 * Run an async API call and track its state.
 *   const { data, loading, error, reload } = useAsync(() => getProduct(id), [id])
 * The previous `data` is kept while a new request is loading (no flicker when filters change).
 */
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let stale = false
    setState((s) => ({ ...s, loading: true, error: null }))
    Promise.resolve(fn())
      .then((data) => { if (!stale) setState({ data, loading: false, error: null }) })
      .catch((error) => { if (!stale) setState({ data: null, loading: false, error }) })
    return () => { stale = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  return { ...state, reload: () => setTick((t) => t + 1) }
}

// shared by the sidebar, marquee, filters ... (the API call is cached, so this is cheap)
export const useCategories = () => useAsync(getCategories, [])
