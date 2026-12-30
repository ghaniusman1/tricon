import { money } from '../utils/format.js'

const paymentMethodLabel = (m) => ({
  cod: 'Cash on delivery',
  stripe: 'Card payment (Stripe)',
  paypal: 'PayPal',
}[m] || m || 'N/A')

export default function OrderConfirmation({ order }) {
  if (!order) return null
  const isCod = order.paymentMethod === 'cod'
  const items = order.items || []
  const discount = order.discount || 0

  return (
    <div className="order-confirm">
      <div className="oc-head">
        <div>
          <h2>{isCod ? 'Order placed' : 'Payment successful'}</h2>
          <p>Order <b>#{order.id}</b> · {new Date(order.createdAt).toLocaleString()}</p>
        </div>
        <span className={`badge ${isCod ? 'badge-cod' : 'badge-paid'}`}>
          {isCod ? 'Cash on delivery' : 'Paid'}
        </span>
      </div>

      <div className="oc-meta">
        <span><i>Payment status</i>{isCod ? 'Pending — due on delivery' : order.paymentStatus}</span>
        <span><i>Payment method</i>{paymentMethodLabel(order.paymentMethod)}</span>
        {order.paidAt && <span><i>Paid at</i>{new Date(order.paidAt).toLocaleString()}</span>}
      </div>

      <div className="oc-items">
        {items.map((it) => (
          <div className="oc-item" key={`${it.productId}-${it.size}-${it.color}`}>
            <div className="oc-img">
              {it.imageUrl
                ? <img src={it.imageUrl} alt={it.title || 'Product'} />
                : <div className="oc-img-empty">No image</div>}
            </div>
            <div className="oc-info">
              <b>{it.title || `Product #${it.productId}`}</b>
              <span>{[it.color, it.size].filter(Boolean).join(' · ') || 'No variant'}</span>
            </div>
            <div className="oc-qty">×{it.qty}</div>
            <div className="oc-price">{money(it.unitPrice)}</div>
            <div className="oc-subtotal">{money(it.subtotal ?? it.unitPrice * it.qty)}</div>
          </div>
        ))}
        {items.length === 0 && <p className="oc-empty">This order has no items.</p>}
      </div>

      <div className="oc-totals">
        <div className="row"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
        {discount > 0 && (
          <div className="row">
            <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
            <span className="green">-{money(discount)}</span>
          </div>
        )}
        <div className="row">
          <span>Shipping</span>
          <span>{order.shippingCost === 0 ? <span className="green">Free</span> : money(order.shippingCost)}</span>
        </div>
        <div className="row big"><b>Total</b><b>{money(order.total)}</b></div>
      </div>

      {isCod
        ? <p className="oc-note">Payment is due when your order is delivered.</p>
        : <p className="oc-note">Thank you for your purchase! A confirmation has been sent to {order.customerEmail}.</p>}
    </div>
  )
}