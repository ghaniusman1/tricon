// Demo coupons (frontend only). Later the .NET backend will validate these.
export const coupons = [
  { code: 'TRICON10', label: '10% off your order', type: 'percent', value: 10, min: 0 },
  { code: 'SAVE5', label: 'US $5 off orders over US $20', type: 'flat', value: 5, min: 20 },
  { code: 'FLASH20', label: '20% off orders over US $50', type: 'percent', value: 20, min: 50 },
]

// -> { ok: true, coupon, discount } | { ok: false, error }
export function checkCoupon(code, subtotal) {
  const c = coupons.find((x) => x.code === code.trim().toUpperCase())
  if (!c) return { ok: false, error: 'Invalid coupon code' }
  if (subtotal < c.min) return { ok: false, error: `Add US $${(c.min - subtotal).toFixed(2)} more to use ${c.code}` }
  const raw = c.type === 'percent' ? (subtotal * c.value) / 100 : c.value
  return { ok: true, coupon: c, discount: Math.min(subtotal, Math.round(raw * 100) / 100) }
}
