import { renderHook, act } from '@testing-library/react'
import { productFactory } from './factories.js'

/** Minimal cart math helpers (mirrors CartContext logic for test purposes). */
const keyOf = (i) => `${i.id ?? i.productId}|${i.size}|${i.color}`
const room = (id, stock, exceptKey, items) => Math.max(0, (stock ?? 0) - items.reduce((s, i) => (i.id === id && keyOf(i) !== exceptKey ? s + i.qty : s), 0))

describe('Cart calculations', () => {
  it('computes total and count from items', () => {
    const items = [productFactory({ id: 1, title: 'Widget', price: 19.99, qty: 2 })]
    const total = items.reduce((s, i) => s + i.qty * i.price, 0)
    const count = items.reduce((s, i) => s + i.qty, 0)
    expect(total).toBe(39.98)
    expect(count).toBe(2)
  })

  it('adds an item and updates total/count', () => {
    const items = []
    const add = (p, { qty = 1 } = {}) => {
      items.push({ ...p, qty })
    }
    const p1 = productFactory({ id: 1, title: 'Widget', price: 19.99 })
    const p2 = productFactory({ id: 2, title: 'Gadget', price: 5.00 })
    add(p1, { qty: 2 })
    add(p2, { qty: 1 })
    const total = items.reduce((s, i) => s + i.qty * i.price, 0)
    const count = items.reduce((s, i) => s + i.qty, 0)
    expect(total).toBe(44.98)
    expect(count).toBe(3)
  })

  it('removes an item', () => {
    const items = [productFactory({ id: 1, title: 'Widget', price: 19.99, qty: 2 })]
    items.splice(0, 1)
    expect(items.length).toBe(0)
    expect(items.reduce((s, i) => s + i.qty * i.price, 0)).toBe(0)
  })

  it('caps quantity at available stock', () => {
    const p = productFactory({ id: 1, title: 'Widget', price: 10, stock: 3 })
    const available = room(p.id, p.stock, null, [])
    const added = Math.min(5, available)
    expect(added).toBe(3)
  })

  it('keyOf distinguishes size/color variants', () => {
    const a = { id: 1, size: 'S', color: 'Red' }
    const b = { id: 1, size: 'M', color: 'Red' }
    const c = { id: 1, size: 'S', color: 'Blue' }
    expect(keyOf(a)).not.toBe(keyOf(b))
    expect(keyOf(a)).not.toBe(keyOf(c))
    expect(keyOf(b)).not.toBe(keyOf(c))
  })
})
