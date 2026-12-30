import { renderHook, act } from '@testing-library/react'
import { CartProvider, useCart } from '../context/CartContext.jsx'
import { productFactory } from './factories.js'

const wrapper = ({ children }) => <CartProvider>{children}</CartProvider>

describe('Cart tier pricing', () => {
  beforeEach(() => {
    localStorage.removeItem('triton-cart')
    localStorage.removeItem('tricon-cart')
  })

  it('prices cart lines with tiers and recalculates when qty changes', () => {
    const p = productFactory({
      id: 1,
      title: 'Widget',
      price: 24.5,
      stock: 100,
      priceTiers: [{ minQty: 3, price: 22 }, { minQty: 10, price: 20 }],
    })
    const { result } = renderHook(() => useCart(), { wrapper })

    act(() => result.current.add(p, { qty: 2 }))
    expect(result.current.total).toBeCloseTo(49)

    const key = result.current.keyOf(result.current.items[0])
    act(() => result.current.setQty(key, 10))
    expect(result.current.total).toBeCloseTo(200)
  })

  it('uses the base price when the product has no tiers', () => {
    const p = productFactory({ id: 2, title: 'Gadget', price: 10, stock: 50 })
    const { result } = renderHook(() => useCart(), { wrapper })

    act(() => result.current.add(p, { qty: 4 }))
    expect(result.current.total).toBeCloseTo(40)
  })
})