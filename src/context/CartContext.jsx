import { createContext, useContext, useEffect, useState } from 'react'
import { getLineTotal } from '../utils/pricing.js'

const CartContext = createContext()
export const useCart = () => useContext(CartContext)

const keyOf = (i) => `${i.id ?? i.productId}|${i.size}|${i.color}`
const normalize = (i) => ({ ...i, id: Number(i.id ?? i.productId) })

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    const migrated = JSON.parse(localStorage.getItem('triton-cart') || '[]')
    const current = JSON.parse(localStorage.getItem('tricon-cart') || '[]')
    const raw = current.length > 0 ? current : migrated
    return raw
      .filter((i) => i && i.title)
      .map(normalize)
      .filter((i) => Number.isInteger(i.id) && i.id > 0)
  })
  const [open, setOpen] = useState(false)
  useEffect(() => {
    localStorage.setItem('tricon-cart', JSON.stringify(items))
  }, [items])

  // Stock is per product (all sizes/colors share it), so the limit is checked across every cart line of that product.
  // `stock` comes from the product now; later the .NET API will send the live value (and re-check on the server).
  const inCart = (id, exceptKey) => items.reduce((s, i) => (i.id === id && keyOf(i) !== exceptKey ? s + i.qty : s), 0)
  const room = (id, stock, exceptKey) => Math.max(0, (stock ?? 0) - inCart(id, exceptKey))

  // returns how many were actually added (0 if the customer already holds all the stock)
  const add = (p, { size = p.sizes?.[0] ?? '-', color = p.colors?.[0]?.name, qty = 1 } = {}) => {
    const id = Number(p.id ?? p.productId)
    if (!Number.isInteger(id) || id <= 0) return 0
    const tiers = Array.isArray(p.priceTiers) ? p.priceTiers : []
    const unitPrice = p.effectivePrice > 0 ? p.effectivePrice : p.price
    const item = { id, slug: p.slug, title: p.title, price: unitPrice, tiers, image: p.image, stock: p.stock, size, color, qty }
    const added = Math.min(qty, room(id, p.stock))
    if (added <= 0) return 0
    setItems((prev) => {
      const found = prev.find((i) => keyOf(i) === keyOf(item))
      return found
        ? prev.map((i) => (keyOf(i) === keyOf(item) ? { ...i, price: unitPrice, tiers, stock: p.stock, qty: i.qty + added } : i))
        : [...prev, { ...item, qty: added }]
    })
    setOpen(true)
    setTimeout(() => setOpen(false), 2000)
    return added
  }
  const setQty = (k, qty) => setItems((p) => p.map((i) => {
    if (keyOf(i) !== k) return i
    return { ...i, qty: Math.max(1, Math.min(qty, room(i.id, i.stock, k))) }
  }))
  const remove = (k) => setItems((p) => p.filter((i) => keyOf(i) !== k))
  const clear = () => setItems([])

  const count = items.reduce((s, i) => s + i.qty, 0)
  const lineTotal = (i) => getLineTotal(i.price, i.tiers, i.qty)
  const total = items.reduce((s, i) => s + lineTotal(i), 0)

  return (
    <CartContext.Provider value={{ items, add, setQty, inCart, room, remove, clear, count, total, lineTotal, keyOf, toast: open }}>
      {children}
    </CartContext.Provider>
  )
}
