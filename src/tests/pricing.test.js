import { getLineTotal, getUnitPrice, normalizeTiers } from '../utils/pricing.js'

describe('pricing tiers', () => {
  const tiers = [{ minQty: 3, price: 22 }, { minQty: 10, price: 20 }]

  it('uses the base price below the first tier', () => {
    expect(getUnitPrice(24.5, tiers, 1)).toBe(24.5)
    expect(getUnitPrice(24.5, tiers, 2)).toBe(24.5)
  })

  it('uses the highest matching tier', () => {
    expect(getUnitPrice(24.5, tiers, 3)).toBe(22)
    expect(getUnitPrice(24.5, tiers, 9)).toBe(22)
    expect(getUnitPrice(24.5, tiers, 10)).toBe(20)
    expect(getUnitPrice(24.5, tiers, 100)).toBe(20)
  })

  it('uses the base price for non-positive quantities', () => {
    expect(getUnitPrice(24.5, tiers, 0)).toBe(24.5)
    expect(getUnitPrice(24.5, tiers, -1)).toBe(24.5)
  })

  it('falls back to base price for missing or invalid tiers', () => {
    expect(getUnitPrice(24.5, [], 50)).toBe(24.5)
    expect(getUnitPrice(24.5, null, 50)).toBe(24.5)
    expect(getUnitPrice(24.5, 'nope', 50)).toBe(24.5)
    expect(getUnitPrice(24.5, [{ minQty: 'x', price: 1 }], 50)).toBe(24.5)
  })

  it('sorts unsorted tiers before applying', () => {
    expect(getUnitPrice(24.5, [{ minQty: 10, price: 20 }, { minQty: 3, price: 22 }], 10)).toBe(20)
  })

  it('computes line totals', () => {
    expect(getLineTotal(24.5, tiers, 2)).toBe(49)
    expect(getLineTotal(24.5, tiers, 10)).toBe(200)
  })

  it('normalizes tiers to numeric values', () => {
    expect(normalizeTiers([{ minQty: '3', price: '22' }])).toEqual([{ minQty: 3, price: 22 }])
  })
})