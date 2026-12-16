// The ONLY file the UI imports data from. Each function documents the endpoint the .NET API should expose.
// Mock bodies below read src/data/*; replace each with `http(...)` from ./client.js when the backend is ready.
import { mock, mockFail } from './client.js'
import { categories, products } from '../data/products.js'
import { coupons, checkCoupon } from '../data/coupons.js'

// ---------- Catalog ----------

/** GET /categories  ->  [{ slug, name, icon, sizes }] */
let categoriesPromise
export const getCategories = () => (categoriesPromise ||= mock(categories))

/**
 * GET /products?q=&category=&sort=&deal=&free=&limit=
 * sort: '' (best match) | 'sold' | 'low' | 'high' | 'new' | 'discount'
 * ->  { items: Product[], total: number }   (filtering, sorting and paging happen on the SERVER)
 */
export function getProducts({ q = '', category = '', sort = '', deal = false, free = false, limit } = {}) {
  let r = products.filter((p) =>
    (!category || p.categorySlug === category) &&
    (!deal || p.discount >= 50) &&
    (!free || p.freeShipping) &&
    p.title.toLowerCase().includes(q.toLowerCase()))
  if (sort === 'low') r = [...r].sort((a, b) => a.price - b.price)
  if (sort === 'high') r = [...r].sort((a, b) => b.price - a.price)
  if (sort === 'sold') r = [...r].sort((a, b) => b.sold - a.sold)
  if (sort === 'discount') r = [...r].sort((a, b) => b.discount - a.discount)
  if (sort === 'new') r = [...r].reverse() // newest = last added
  return mock({ items: limit ? r.slice(0, limit) : r, total: r.length })
}

/** GET /products/{id}  ->  Product | null (404) */
export const getProduct = (id) => mock(products.find((p) => p.id === Number(id)) || null)

/** GET /products/{id}/related?limit=  ->  Product[] */
export function getRelatedProducts(id, limit = 5) {
  const p = products.find((x) => x.id === Number(id))
  if (!p) return mock([])
  const same = products.filter((x) => x.categorySlug === p.categorySlug && x.id !== p.id)
  const other = products.filter((x) => x.categorySlug !== p.categorySlug)
  return mock(same.concat(other).slice(0, limit))
}

// ---------- Coupons ----------

/** GET /coupons  ->  [{ code, label, min }]  (coupons the customer can use) */
export const getCoupons = () => mock(coupons)

/** POST /coupons/apply { code, subtotal }  ->  { coupon, discount }   (400 + message when invalid) */
export function applyCoupon(code, subtotal) {
  const r = checkCoupon(code, subtotal)
  return r.ok ? mock({ coupon: r.coupon, discount: r.discount }) : mockFail(r.error)
}

// ---------- Orders ----------

/**
 * POST /orders { customer, payment, couponCode, items: [{ productId, size, color, qty }] }
 * ->  { id, total }
 * The server must re-price the items, re-check stock + coupon, and reduce stock. Never trust the browser's totals.
 */
export function placeOrder({ customer, payment, couponCode, items }) {
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0)
  const c = couponCode ? checkCoupon(couponCode, subtotal) : null
  const total = Math.max(0, subtotal - (c?.ok ? c.discount : 0))
  return mock({ id: Math.floor(100000 + Math.random() * 900000), total, customer, payment })
}

// ---------- Auth ----------

/** POST /auth/register { name, email, password }  ->  { name } (+ token later) */
export const register = ({ name }) => mock({ name })

/** POST /auth/login { email, password }  ->  { name } (+ token later) */
export const login = ({ email }) => mock({ name: email.split('@')[0] })

/**
 * POST /auth/social { provider: 'google' | 'facebook' }  ->  { name } (+ token later)
 * Real version: redirect to the provider's OAuth consent screen, the server exchanges the code for the profile.
 */
export const socialLogin = (provider) => mock({ name: `${provider[0].toUpperCase()}${provider.slice(1)} user` })
