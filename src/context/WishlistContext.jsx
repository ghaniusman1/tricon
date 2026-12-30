import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { useAuth } from './AuthContext.jsx'
import { getWishlist, addToWishlist, removeFromWishlist, checkWishlist } from '../api/index.js'
import { useToast } from './ToastContext.jsx'

const WishlistContext = createContext()
export const useWishlist = () => useContext(WishlistContext)

export function WishlistProvider({ children }) {
  const { isAuthenticated } = useAuth()
  const { showToast } = useToast()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)

  const refresh = useCallback(async () => {
    if (!isAuthenticated) { setItems([]); return }
    setLoading(true)
    try {
      const data = await getWishlist()
      setItems(Array.isArray(data) ? data : [])
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated])

  useEffect(() => { refresh() }, [refresh])

  const isSaved = useCallback((productId) => items.some((i) => Number(i.productId) === Number(productId)), [items])

  const toggle = useCallback(async (product) => {
    const pid = Number(product?.id ?? product?.productId)
    if (!isAuthenticated) { showToast('Please sign in to save items', 'info'); return false }
    if (isSaved(pid)) {
      try {
        await removeFromWishlist(pid)
        setItems((prev) => prev.filter((i) => Number(i.productId) !== pid))
        showToast('Removed from wishlist', 'info')
        return false
      } catch {
        showToast('Could not update wishlist', 'error')
        return true
      }
    }
    try {
      const res = await addToWishlist(pid)
      setItems((prev) => [{ id: res?.id, productId: pid, product, createdAt: res?.createdAt || new Date().toISOString() }, ...prev])
      showToast('Added to wishlist', 'success')
      return true
    } catch (e) {
      if (e?.status === 409) showToast('Already in wishlist', 'info')
      else showToast('Could not update wishlist', 'error')
      return false
    }
  }, [isAuthenticated, isSaved, showToast])

  const remove = useCallback(async (productId) => {
    const pid = Number(productId)
    try {
      await removeFromWishlist(pid)
      setItems((prev) => prev.filter((i) => Number(i.productId) !== pid))
      showToast('Removed from wishlist', 'info')
    } catch {
      showToast('Could not remove item', 'error')
    }
  }, [showToast])

  const count = items.length

  return (
    <WishlistContext.Provider value={{ items, count, loading, isSaved, toggle, remove, refresh }}>
      {children}
    </WishlistContext.Provider>
  )
}
