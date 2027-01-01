import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext.jsx'
import { money } from '../utils/format.js'
import { applyCoupon, placeOrder } from '../api/index.js'
import CouponCard from '../components/CouponCard.jsx'

const payments = [
  ['cod', '💵', 'Cash on delivery', 'Pay when your order arrives'],
  ['card', '💳', 'Credit / debit card', 'Visa, Mastercard'],
  ['paypal', '🅿️', 'PayPal', 'Pay with your PayPal account'],
]

export default function Checkout() {
  const { items, total, clear, keyOf } = useCart()
  const [done, setDone] = useState(null)
  const [pay, setPay] = useState('cod')
  const [coupon, setCoupon] = useState(null) // { coupon, discount } answered by the API
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [f, setF] = useState({ name: '', phone: '', address: '', city: '', country: 'Pakistan' })
  const ch = (e) => setF({ ...f, [e.target.name]: e.target.value })

  if (done) return (
    <div className="container empty">
      <h2>✅ Order placed!</h2>
      <p>Order #{done.id} · Thank you, {done.name}.</p>
      <p>Total paid on delivery: <b>{money(done.total)}</b></p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link to={`/track-order?order=${done.id}`} className="btn-line">Track this order</Link>
        <Link to="/" className="btn-red">Continue shopping</Link>
      </div>
    </div>
  )
  if (!items.length) return <div className="container empty"><h2>Nothing to checkout</h2><Link to="/products" className="btn-red">Go shopping</Link></div>

  const discount = coupon?.discount || 0
  const grand = Math.max(0, total - discount)

  // the API validates the code against the real cart total; it throws Error(message) when invalid
  const redeem = async (code) => setCoupon(await applyCoupon(code, total))

  const place = async (e) => {
    e.preventDefault()
    setBusy(true); setErr('')
    try {
      const order = await placeOrder({
        customer: f,
        payment: pay,
        couponCode: coupon?.coupon.code,
        items: items.map((i) => ({ productId: i.id, size: i.size, color: i.color, qty: i.qty, price: i.price })),
      })
      setDone({ id: order.id, name: f.name, total: order.total })
      clear()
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
      <form className="ck-form" onSubmit={place}>

        <section className="ck-card">
          <h4><i>1</i> Shipping address</h4>
          <div className="form-grid">
            <input required name="name" placeholder="Full name" value={f.name} onChange={ch} />
            <input required name="phone" placeholder="Phone number" value={f.phone} onChange={ch} />
            <input required name="address" placeholder="Street address" value={f.address} onChange={ch} className="full" />
            <input required name="city" placeholder="City" value={f.city} onChange={ch} />
            <input required name="country" placeholder="Country" value={f.country} onChange={ch} />
          </div>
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
                <div className="sum-img"><img src={i.image} alt="" /><em>{i.qty}</em></div>
                <span className="sum-name">{i.title}</span>
                <b>{money(i.price * i.qty)}</b>
              </div>
            ))}
          </div>
          <hr />
          <div className="row"><span>Subtotal</span><span>{money(total)}</span></div>
          {discount > 0 && <div className="row"><span>Discount ({coupon.coupon.code})</span><span className="green">-{money(discount)}</span></div>}
          <div className="row"><span>Shipping</span><span className="green">Free</span></div>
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
