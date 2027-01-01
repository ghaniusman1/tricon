import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { trackOrder } from '../api/index.js'
import Steps from '../components/Steps.jsx'
import { money, formatDate, formatDateTime } from '../utils/format.js'

const PAY_LABELS = {
  cod: 'Cash on Delivery',
  stripe: 'Card (Stripe)',
  paypal: 'PayPal',
}

export default function OrderInfo() {
  const [params] = useSearchParams()
  const orderId = params.get('order') || ''
  const email = params.get('email') || ''
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!orderId || !email) {
      setLoading(false)
      setErr('Order number or email is missing from this link.')
      return
    }
    let active = true
    setLoading(true)
    setErr('')
    trackOrder(Number(orderId), email)
      .then((res) => { if (active) setOrder(res) })
      .catch((e) => { if (active) setErr(e?.message || 'Could not load order details.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [orderId, email])

  if (loading) {
    return (
      <div className="container" style={{ padding: '40px 16px' }}>
        <div className="spinner-box"><div className="spinner" /> Loading order details…</div>
      </div>
    )
  }

  if (err || !order) {
    return (
      <div className="container empty" style={{ padding: '48px 16px' }}>
        <h2>Order details unavailable</h2>
        <p style={{ color: '#64748b', marginBottom: 18 }}>{err || 'No matching order was found.'}</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/track-order" className="btn-red">Track Manually</Link>
          <Link to="/" className="btn-outline">Back to Home</Link>
        </div>
      </div>
    )
  }

  const status = order.status || 'Pending'
  const fulfillment = order.fulfillmentStatus || ''
  const isCancelled = status === 'Cancelled' || status === 'Refunded'
  const isDelivered = status === 'Delivered' || fulfillment === 'Delivered'
  let stepIdx = 0
  if (isDelivered) stepIdx = 3
  else if (status === 'Shipped' || fulfillment === 'Shipped' || fulfillment === 'InTransit' || fulfillment === 'OutForDelivery') stepIdx = 2
  else if (status === 'Processing' || fulfillment === 'Processing' || fulfillment === 'ReadyToShip') stepIdx = 1

  const primaryShipment = order.shipments?.[0]
  const trackSteps = [
    { key: 'placed', label: 'Order Placed', icon: 'placed', sub: 'Order confirmed', date: formatDate(order.createdAt) },
    { key: 'processing', label: 'Processing', icon: 'processing', sub: stepIdx >= 1 ? (fulfillment === 'ReadyToShip' ? 'Ready to ship' : 'Packing items') : 'Awaiting pack' },
    { key: 'shipped', label: 'Shipped', icon: 'shipped', sub: order.carrier ? `Via ${order.carrier}` : (stepIdx >= 2 ? 'In transit' : 'Pending dispatch'), date: order.shippedAt || primaryShipment?.shippedAt ? formatDate(order.shippedAt || primaryShipment?.shippedAt) : '' },
    { key: 'delivered', label: 'Delivered', icon: 'delivered', sub: isDelivered ? 'Package delivered' : (primaryShipment?.estimatedDeliveryAt ? `Est. ${formatDate(primaryShipment.estimatedDeliveryAt)}` : 'Final destination'), date: order.deliveredAt ? formatDate(order.deliveredAt) : '' },
  ]

  const payLabel = PAY_LABELS[String(order.paymentMethod || '').toLowerCase()] || (order.paymentMethod ? String(order.paymentMethod).toUpperCase() : '—')
  const items = order.items || []

  return (
    <div className="container" style={{ padding: '28px 16px 56px', maxWidth: 960 }}>
      <div className="contact-v2-form" style={{ display: 'grid', gap: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, borderBottom: '1px solid #e2e8f0', paddingBottom: 16 }}>
          <div>
            <span className="contact-v2-pill" style={{ marginBottom: 6 }}>Order Details</span>
            <h1 style={{ margin: 0, fontSize: '1.65rem' }}>Order #{order.id}</h1>
            <div style={{ fontSize: '0.86rem', color: '#64748b', marginTop: 4 }}>
              Placed on {formatDateTime(order.createdAt)}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className={`status-badge ${status.toLowerCase()}`}>{status}</span>
            <button type="button" className="admin-btn-sm" onClick={() => window.print()}>🖨️ Print</button>
          </div>
        </div>

        <div className="track-order-summary-grid">
          <div className="track-summary-card">
            <small>Customer</small>
            <b>{order.customerName || 'Customer'}</b>
          </div>
          <div className="track-summary-card">
            <small>Payment Mode</small>
            <b>{payLabel}{order.paymentStatus ? ` · ${order.paymentStatus}` : ''}</b>
          </div>
          {order.fulfillmentStatus && (
            <div className="track-summary-card">
              <small>Fulfillment</small>
              <b>{order.fulfillmentStatus}</b>
            </div>
          )}
          <div className="track-summary-card">
            <small>Order Total</small>
            <b>{money(order.total)}</b>
          </div>
          {order.trackingNumber && (
            <div className="track-summary-card">
              <small>Tracking</small>
              <b>{order.carrier ? `${order.carrier} · ` : ''}{order.trackingNumber}</b>
            </div>
          )}
        </div>

        {isCancelled ? (
          <div className="track-cancelled-banner">
            <strong>Order {status}</strong>
            <span>This order has been {status.toLowerCase()}. Please contact support if you have any questions.</span>
          </div>
        ) : (
          <Steps steps={trackSteps} current={stepIdx} completed={isDelivered} />
        )}

        {order.shippingAddress && (
          <div className="track-summary-card">
            <small>Shipping Address</small>
            <b>{order.shippingAddress}</b>
          </div>
        )}

        {items.length > 0 && (
          <div className="admin-table-wrap" style={{ border: '1px solid #e2e8f0', borderRadius: 12 }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Variant</th>
                  <th style={{ textAlign: 'right' }}>Qty</th>
                  <th style={{ textAlign: 'right' }}>Unit Price</th>
                  <th style={{ textAlign: 'right' }}>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, idx) => (
                  <tr key={idx}>
                    <td><b>{it.title}</b></td>
                    <td>{[it.size, it.color].filter((v) => v && v !== '-').join(' / ') || '—'}</td>
                    <td style={{ textAlign: 'right' }}>{it.qty}</td>
                    <td style={{ textAlign: 'right' }}>{money(it.unitPrice)}</td>
                    <td style={{ textAlign: 'right' }}><b>{money(it.qty * it.unitPrice)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ display: 'grid', gap: 6, maxWidth: 320, marginLeft: 'auto', width: '100%', fontSize: '0.92rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><span>{money(order.subtotal ?? order.total)}</span></div>
          {(order.discount ?? 0) > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#059669' }}>
              <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
              <span>-{money(order.discount)}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Shipping</span>
            <span>{(order.shippingCost ?? 0) === 0 ? 'Free' : money(order.shippingCost)}</span>
          </div>
          {(order.taxAmount ?? 0) > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Tax</span><span>{money(order.taxAmount)}</span></div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #0f172a', paddingTop: 8, fontWeight: 800, fontSize: '1.05rem' }}>
            <span>Total</span><span>{money(order.total)}</span>
          </div>
        </div>

        {order.shipments?.length > 0 && (
          <div style={{ display: 'grid', gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Shipments</h3>
            {order.shipments.map((s) => (
              <div key={s.id} style={{ padding: 12, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <b>{s.carrier}</b> ({s.service}) {s.trackingNumber ? `· #${s.trackingNumber}` : ''}
                  <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                    {s.shippedAt ? `Shipped: ${formatDate(s.shippedAt)}` : ''}
                    {s.estimatedDeliveryAt ? ` · Est. Delivery: ${formatDate(s.estimatedDeliveryAt)}` : ''}
                  </div>
                </div>
                <span className={`status-badge ${s.status === 'Delivered' ? 'delivered' : s.status === 'Exception' ? 'cancelled' : 'pending'}`}>{s.status}</span>
              </div>
            ))}
          </div>
        )}

        {order.timeline?.length > 0 && (
          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: '1rem' }}>Order Timeline</h3>
            <ul className="odv-timeline">
              {order.timeline.map((ev, i) => (
                <li key={i}>
                  <span className="odv-dot" />
                  <div className="odv-ev-body">
                    <div className="odv-ev-head">
                      <b>{ev.eventType}</b>
                      <small>{formatDateTime(ev.createdAt)}</small>
                    </div>
                    <p>{ev.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
