import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { money } from '../utils/format.js'
import QtyStepper from '../components/QtyStepper.jsx'

export default function Cart() {
  const { items, setQty, remove, total, lineTotal, count, keyOf, room } = useCart()
  const { get } = useSettings()
  if (items.length === 0)
    return <div className="container empty"><h2>Your cart is empty</h2><p>Add something you love!</p><Link to="/products" className="btn-red">Start shopping</Link></div>

  const freeThreshold = Number(get('shipping.free_threshold', '10')) || 0
  const shipping = total >= freeThreshold ? 0 : 5.99

  return (
    <div className="container cart-page">
      <div>
        <h1>Shopping cart ({count})</h1>
        <div className="block-card">
          <div className="store-line">
            <span className="store-logo">T</span>
            <b>Tricon Official Store</b>
            <span className="store-tag">✓ Official</span>
          </div>
          {items.map((i) => {
            const k = keyOf(i)
            return (
              <div className="cart-item" key={k}>
                <img src={i.image} alt={i.title} />
                <div className="grow">
                  <Link to={`/p/${i.slug || i.id}`}>{i.title}</Link>
                  <small>{i.color}{i.size !== '-' ? ` · ${i.size}` : ''}</small>
                  <button className="btn-link" onClick={() => remove(k)}>Remove</button>
                </div>
                <div className="qty-col">
                  {/* max = what is left after the other cart lines of the same product */}
                  <QtyStepper value={i.qty} onChange={(n) => setQty(k, n)} max={Math.max(1, room(i.id, i.stock, k))} />
                  {i.stock != null && i.qty >= room(i.id, i.stock, k) && <small className="low">Max available: {i.stock}</small>}
                </div>
                <b className="line-price">{money(lineTotal(i))}</b>
              </div>
            )
          })}
        </div>
      </div>
      <aside className="summary-card">
        <h3>Order summary</h3>
      <div className="row"><span>Items ({count})</span><span>{money(total)}</span></div>
      <div className="row"><span>Shipping</span><span>{shipping === 0 ? <span className="green">Free</span> : money(shipping)}</span></div>
      <hr />
      <div className="row big"><b>Total</b><b>{money(total + shipping)}</b></div>
        <Link to="/checkout" className="btn-red block">Checkout ({count})</Link>
        <small>🛡 Protected by Tricon Buyer Protection</small>
      </aside>
    </div>
  )
}
