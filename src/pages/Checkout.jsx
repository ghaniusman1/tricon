import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext.jsx'
import { getUnitPrice } from '../utils/pricing.js'
import { useSettings } from '../context/SettingsContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { money } from '../utils/format.js'
import { applyCoupon, placeOrder, createCheckoutSession, calculateShipping } from '../api/index.js'
import CouponCard from '../components/CouponCard.jsx'

const payments = [
  ['cod', '💵', 'Cash on delivery', 'Pay when your order arrives'],
  ['stripe', '💳', 'Card payment (Stripe)', 'Secure card payment via Stripe'],
]

const usStates = [
  ['AL', 'Alabama'],
  ['AK', 'Alaska'],
  ['AZ', 'Arizona'],
  ['AR', 'Arkansas'],
  ['CA', 'California'],
  ['CO', 'Colorado'],
  ['CT', 'Connecticut'],
  ['DE', 'Delaware'],
  ['DC', 'District of Columbia'],
  ['FL', 'Florida'],
  ['GA', 'Georgia'],
  ['HI', 'Hawaii'],
  ['ID', 'Idaho'],
  ['IL', 'Illinois'],
  ['IN', 'Indiana'],
  ['IA', 'Iowa'],
  ['KS', 'Kansas'],
  ['KY', 'Kentucky'],
  ['LA', 'Louisiana'],
  ['ME', 'Maine'],
  ['MD', 'Maryland'],
  ['MA', 'Massachusetts'],
  ['MI', 'Michigan'],
  ['MN', 'Minnesota'],
  ['MS', 'Mississippi'],
  ['MO', 'Missouri'],
  ['MT', 'Montana'],
  ['NE', 'Nebraska'],
  ['NV', 'Nevada'],
  ['NH', 'New Hampshire'],
  ['NJ', 'New Jersey'],
  ['NM', 'New Mexico'],
  ['NY', 'New York'],
  ['NC', 'North Carolina'],
  ['ND', 'North Dakota'],
  ['OH', 'Ohio'],
  ['OK', 'Oklahoma'],
  ['OR', 'Oregon'],
  ['PA', 'Pennsylvania'],
  ['RI', 'Rhode Island'],
  ['SC', 'South Carolina'],
  ['SD', 'South Dakota'],
  ['TN', 'Tennessee'],
  ['TX', 'Texas'],
  ['UT', 'Utah'],
  ['VT', 'Vermont'],
  ['VA', 'Virginia'],
  ['WA', 'Washington'],
  ['WV', 'West Virginia'],
  ['WI', 'Wisconsin'],
  ['WY', 'Wyoming'],
]

const zipPattern = /^\d{5}(-\d{4})?$/
const phonePattern = /^(\+1\s?)?(\d{3}[-.\s]?\d{3}[-.\s]?\d{4})$/

export default function Checkout() {
  const { items, total, lineTotal, clear, keyOf, remove } = useCart()
  const { user, isAuthenticated } = useAuth()
  const { get } = useSettings()
  const navigate = useNavigate()
  const [pay, setPay] = useState('cod')
  const [coupon, setCoupon] = useState(null)
  const [zoneShipping, setZoneShipping] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [formErr, setFormErr] = useState({})
  const [f, setF] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    zip: '',
    country: 'United States',
  })
  const ch = (e) => setF({ ...f, [e.target.name]: e.target.value })
  const productIdOf = (i) => Number(i.productId ?? i.id)

  useEffect(() => {
    if (user) {
      setF((p) => ({
        ...p,
        name: p.name || user.name,
        email: p.email || user.email,
      }))
    }
  }, [user])

  const validateForm = () => {
    const e = {}
    if (!f.name.trim()) e.name = 'Full name is required'
    if (!f.email.trim()) e.email = 'Email address is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = 'Enter a valid email address'
    if (!f.phone.trim()) e.phone = 'Phone number is required'
    else if (!phonePattern.test(f.phone)) e.phone = 'Enter a valid US phone number'
    if (!f.address.trim()) e.address = 'Street address is required'
    if (!f.city.trim()) e.city = 'City is required'
    if (!f.state.trim()) e.state = 'State is required'
    if (!f.zip.trim()) e.zip = 'ZIP code is required'
    else if (!zipPattern.test(f.zip)) e.zip = 'Enter a valid US ZIP code'
    if (!f.country.trim()) e.country = 'Country is required'
    setFormErr(e)
    return Object.keys(e).length === 0
  }

  useEffect(() => {
    if (!f.state) { setZoneShipping(null); return }
    calculateShipping(f.state, total)
      .then((res) => setZoneShipping(res))
      .catch(() => setZoneShipping(null))
  }, [f.state, total])

  if (!items.length) return <div className="container empty"><h2>Nothing to checkout</h2><Link to="/products" className="btn-red">Go shopping</Link></div>

  const discount = coupon?.discount || 0
  const freeThreshold = Number(get('shipping.free_threshold', '10')) || 0
  const flatRate = Number(get('shipping.flat_rate', '5.99')) || 0
  const baseShipping = zoneShipping ? Number(zoneShipping.shippingCost) : (total >= freeThreshold ? 0 : flatRate)
  const shipping = (coupon?.freeShipping || coupon?.coupon?.freeShipping) ? 0 : baseShipping
  const taxEnabled = get('tax.enabled', 'false') === 'true'
  const taxRate = taxEnabled ? Math.max(0, Math.min(100, Number(get('tax.rate', '0')) || 0)) : 0
  const taxable = Math.max(0, total - discount)
  const tax = taxRate > 0 ? Math.round(taxable * (taxRate / 100) * 100) / 100 : 0
  const grand = Math.max(0, taxable + shipping + tax)

  const redeem = async (code) => setCoupon(await applyCoupon(code, total, items.map((i) => ({ productId: productIdOf(i), qty: i.qty, price: getUnitPrice(i.price, i.tiers, i.qty) }))))

  const place = async (e) => {
    e.preventDefault()
    setBusy(true); setErr(''); setFormErr({})
    if (!validateForm()) { setBusy(false); return }
    // Drop any cart line with a missing/zero product id (stale localStorage entries) and persist the cleanup.
    const valid = items.filter((i) => Number.isInteger(productIdOf(i)) && productIdOf(i) > 0 && i.title)
    items.filter((i) => !(Number.isInteger(productIdOf(i)) && productIdOf(i) > 0 && i.title)).forEach((i) => remove(keyOf(i)))
    if (valid.length === 0) {
      setErr('Your cart has no valid items. Please update your cart.')
      setBusy(false)
      return
    }
    try {
      const order = await placeOrder({
        customer: { ...f, email: f.email || user?.email },
        payment: pay === 'stripe' ? 'stripe' : pay,
        couponCode: coupon?.coupon.code,
        items: valid.map((i) => ({ productId: productIdOf(i), size: i.size, color: i.color, qty: i.qty, price: getUnitPrice(i.price, i.tiers, i.qty) })),
      })
      if (pay === 'stripe') {
        const session = await createCheckoutSession(order.id)
        if (session?.checkoutUrl) {
          window.location.href = session.checkoutUrl
          return
        }
        throw new Error('Failed to create Stripe checkout session')
      }
      clear()
      navigate(`/checkout/success?order_id=${order.id}`, {
        state: {
          guestOrder: {
            id: order.id,
            status: 'Pending',
            paymentStatus: 'Pending',
            paymentMethod: pay,
            createdAt: new Date().toISOString(),
            customerName: f.name,
            customerEmail: f.email || user?.email || '',
            shippingAddress: [f.address, f.city, f.state, f.zip, f.country].filter(Boolean).join(', '),
            couponCode: coupon?.coupon?.code || null,
            subtotal: order.subtotal ?? total,
            discount: order.discount ?? discount,
            shippingCost: order.shippingCost ?? shipping,
            total: order.total ?? grand,
            items: (order.items || []).map((i) => ({
              productId: i.productId,
              title: i.title,
              size: i.size,
              color: i.color,
              qty: i.qty,
              unitPrice: i.unitPrice,
              subtotal: i.subtotal ?? (i.unitPrice * i.qty),
            })),
          },
        },
      })
      return
    } catch (e2) {
      setErr(e2.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container ck-page">
      <h1>Checkout</h1>
      <div className="cart-page">
      <form className="ck-form" onSubmit={place} noValidate>

        <section className="ck-card">
          <h4><i>1</i> Shipping address</h4>
          <div className="form-grid">
            <div className="fld">
              <label htmlFor="name">Full name <span className="form-field-required">*</span></label>
              <input id="name" required name="name" placeholder="Full name" value={f.name} onChange={ch} className={formErr.name ? 'has-error' : ''} />
              {formErr.name && <span className="fld-err" role="alert">{formErr.name}</span>}
            </div>
            <div className="fld">
              <label htmlFor="email">Email address <span className="form-field-required">*</span></label>
              <input id="email" required name="email" type="email" placeholder="Email address" value={f.email} onChange={ch} className={formErr.email ? 'has-error' : ''} />
              {formErr.email && <span className="fld-err" role="alert">{formErr.email}</span>}
            </div>
            <div className="fld full">
              <label htmlFor="phone">Phone number <span className="form-field-required">*</span></label>
              <input id="phone" required name="phone" placeholder="(555) 123-4567" value={f.phone} onChange={ch} className={formErr.phone ? 'has-error' : ''} />
              {formErr.phone && <span className="fld-err" role="alert">{formErr.phone}</span>}
            </div>
            <div className="fld full">
              <label htmlFor="address">Street address <span className="form-field-required">*</span></label>
              <input id="address" required name="address" placeholder="123 Main St" value={f.address} onChange={ch} className={formErr.address ? 'has-error' : ''} />
              {formErr.address && <span className="fld-err" role="alert">{formErr.address}</span>}
            </div>
            <div className="fld">
              <label htmlFor="country">Country <span className="form-field-required">*</span></label>
              <input id="country" readOnly name="country" value="United States" style={{ background: '#f8fafc', color: '#475569' }} />
              <small style={{ color: '#64748b', fontSize: '0.75rem' }}>US delivery only</small>
            </div>
            <div className="fld">
              <label htmlFor="state">State <span className="form-field-required">*</span></label>
              <select id="state" required name="state" value={f.state} onChange={ch} className={formErr.state ? 'has-error' : ''}>
                <option value="">Select state</option>
                {usStates.map(([code, name]) => <option key={code} value={code}>{name} ({code})</option>)}
              </select>
              {formErr.state && <span className="fld-err" role="alert">{formErr.state}</span>}
            </div>
            <div className="fld">
              <label htmlFor="city">City <span className="form-field-required">*</span></label>
              <input id="city" required name="city" placeholder="City" value={f.city} onChange={ch} className={formErr.city ? 'has-error' : ''} />
              {formErr.city && <span className="fld-err" role="alert">{formErr.city}</span>}
            </div>
            <div className="fld">
              <label htmlFor="zip">ZIP code <span className="form-field-required">*</span></label>
              <input id="zip" required name="zip" placeholder="12345" value={f.zip} onChange={ch} className={formErr.zip ? 'has-error' : ''} />
              {formErr.zip && <span className="fld-err" role="alert">{formErr.zip}</span>}
            </div>
          </div>
          <p className="ck-note">Shipping: US ${flatRate} flat · Free on orders over US ${freeThreshold}. Sales tax is calculated at checkout based on your shipping address.</p>
        </section>

        <section className="ck-card">
          <h4><i>2</i> Payment method</h4>
          <div className="pay-list">
            {payments.map(([v, ic, l, d]) => (
              <label key={v} className={`pay-opt${pay === v ? ' on' : ''}`}>
                <input type="radio" name="pay" checked={pay === v} onChange={() => setPay(v)} />
                <span className="pay-ic">{ic}</span>
                <span className="pay-txt"><b>{l}</b><small>{d}</small></span>
                <span className="pay-dot" aria-hidden />
              </label>
            ))}
          </div>
        </section>

        {err && <p className="coupon-err" role="alert">{err}</p>}
        <button className="btn-red block ck-place" disabled={busy}>{busy ? 'Placing order…' : `Place order · ${money(grand)}`}</button>
        <p className="ck-note">🔒 Secure checkout · Protected by Tricon Buyer Protection</p>
      </form>

      <div className="ck-side">
        <aside className="summary-card">
          <h3>Order summary</h3>
          <div className="sum-items">
            {items.map((i) => (
              <div className="sum-item" key={keyOf(i)}>
                <div className="sum-img"><img src={i.image} alt={i.title || 'Product image'} /><em>{i.qty}</em></div>
                <span className="sum-name">{i.title}</span>
                <b>{money(lineTotal(i))}</b>
              </div>
            ))}
          </div>
          <hr />
      <div className="row"><span>Subtotal</span><span>{money(total)}</span></div>
      {discount > 0 && <div className="row"><span>Discount ({coupon.coupon.code})</span><span className="green">-{money(discount)}</span></div>}
      <div className="row"><span>Shipping</span><span>{shipping === 0 ? <span className="green">Free</span> : money(shipping)}</span></div>
      {tax > 0 && <div className="row"><span>Tax ({taxRate}%)</span><span>{money(tax)}</span></div>}
          <hr />
          <div className="row big"><b>Total</b><b>{money(grand)}</b></div>
          {discount > 0 && <small className="saved">🎉 You saved {money(discount)}</small>}
        </aside>

        <CouponCard subtotal={total} applied={coupon?.coupon || null} onApply={redeem} onRemove={() => setCoupon(null)} />
      </div>
      </div>
    </div>
  )
}
