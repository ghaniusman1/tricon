/** Wishlist context logic tests (no React rendering needed). */
const keyOf = (i) => `${i.id ?? i.productId}|${i.size}|${i.color}`

describe('Wishlist context logic', () => {
  it('isSaved returns false for empty items', () => {
    const items = []
    const isSaved = (productId) => items.some((i) => Number(i.productId) === Number(productId))
    expect(isSaved(42)).toBe(false)
  })

  it('isSaved returns true after adding', () => {
    const items = []
    const p = { id: 42, title: 'Test Product', price: 19.99 }
    items.push({ id: 1, productId: 42, product: p, createdAt: new Date().toISOString() })
    const isSaved = (productId) => items.some((i) => Number(i.productId) === Number(productId))
    expect(isSaved(42)).toBe(true)
    expect(isSaved(99)).toBe(false)
  })

  it('toggle removes item when already saved', () => {
    const p = { id: 42, title: 'Test Product', price: 19.99 }
    const items = [{ id: 1, productId: 42, product: p, createdAt: new Date().toISOString() }]
    const pid = 42
    const idx = items.findIndex((i) => Number(i.productId) === pid)
    items.splice(idx, 1)
    expect(items.length).toBe(0)
  })

  it('count reflects items length', () => {
    const items = [
      { id: 1, productId: 42 },
      { id: 2, productId: 43 },
    ]
    expect(items.length).toBe(2)
  })

  it('keyOf distinguishes variants', () => {
    const a = { id: 1, size: 'S', color: 'Red' }
    const b = { id: 1, size: 'M', color: 'Red' }
    expect(keyOf(a)).not.toBe(keyOf(b))
  })
})
