import { createContext, useContext, useEffect, useState } from 'react'

const CartContext = createContext()
export const useCart = () => useContext(CartContext)

const keyOf = (i) => `${i.id}|${i.size}|${i.color}`

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => JSON.parse(localStorage.getItem('tricon-cart') || '[]'))
  const [open, setOpen] = useState(false)
  useEffect(() => {
    localStorage.setItem('tricon-cart', JSON.stringify(items))
  }, [items])

  // Stock is per product (all sizes/colors share it), so the limit is checked across every cart line of that product.
  // `stock` comes from the product now; later the .NET API will send the live value (and re-check on the server).
  const inCart = (id, exceptKey) => items.reduce((s, i) => (i.id === id && keyOf(i) !== exceptKey ? s + i.qty : s), 0)
  const room = (id, stock, exceptKey) => Math.max(0, (stock ?? Infinity) - inCart(id, exceptKey))

  // returns how many were actually added (0 if the customer already holds all the stock)
  const add = (p, { size = p.sizes?.[0] ?? '-', color = p.colors[0].name, qty = 1 } = {}) => {
    const item = { id: p.id, title: p.title, price: p.price, image: p.image, stock: p.stock, size, color, qty }
    const added = Math.min(qty, room(p.id, p.stock))
    if (added <= 0) return 0
    setItems((prev) => {
      const found = prev.find((i) => keyOf(i) === keyOf(item))
      return found
        ? prev.map((i) => (keyOf(i) === keyOf(item) ? { ...i, stock: p.stock, qty: i.qty + added } : i))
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
  const total = items.reduce((s, i) => s + i.qty * i.price, 0)

  return (
    <CartContext.Provider value={{ items, add, setQty, inCart, room, remove, clear, count, total, keyOf, toast: open }}>
      {children}
    </CartContext.Provider>
  )
}
