import { useEffect, useState } from 'react'
import { money } from '../utils/format.js'
import { getOrderTimeline, addOrderNote, updateOrderTracking } from '../api/index.js'
import Button from './Button.jsx'

export default function OrderDetailView({ order, onClose, showSuccess, showError }) {
  const [timeline, setTimeline] = useState([])
  const [note, setNote] = useState('')
  const [isInternal, setIsInternal] = useState(true)
  const [savingNote, setSavingNote] = useState(false)
  const [carrier, setCarrier] = useState(order?.carrier || '')
  const [tracking, setTracking] = useState(order?.trackingNumber || '')
  const [savingTrack, setSavingTrack] = useState(false)

  const orderId = order?.id
  const items = order?.items || order?.Items || []
  const computedSubtotal = items.reduce((sum, it) => {
    const qty = it.qty ?? it.Qty ?? 0
    const price = it.unitPrice ?? it.UnitPrice ?? 0
    return sum + qty * price
  }, 0)

  const loadTimeline = async () => {
    if (!orderId) return
    try {
      const list = await getOrderTimeline(orderId)
      setTimeline(Array.isArray(list) ? list : [])
    } catch {
      setTimeline([])
    }
  }

  useEffect(() => {
    setCarrier(order?.carrier || '')
    setTracking(order?.trackingNumber || '')
    loadTimeline()
  }, [orderId])

  const submitNote = async (e) => {
    e.preventDefault()
    if (!note.trim()) return
    setSavingNote(true)
    try {
      await addOrderNote(orderId, { note: note.trim(), isInternal })
      setNote('')
      showSuccess?.('Note added to order')
      loadTimeline()
    } catch (err) {
      showError?.(err.message || 'Failed to add note')
    } finally {
      setSavingNote(false)
    }
  }

  const submitTracking = async (e) => {
    e.preventDefault()
    setSavingTrack(true)
    try {
      await updateOrderTracking(orderId, { carrier: carrier.trim(), trackingNumber: tracking.trim() })
      showSuccess?.('Tracking updated')
      loadTimeline()
    } catch (err) {
      showError?.(err.message || 'Failed to update tracking')
    } finally {
      setSavingTrack(false)
    }
  }

  if (!order) return null

  const statusKey = (order.status || 'Pending').toLowerCase()
  const payStatus = order.paymentStatus || 'Pending'
  const payKey = payStatus.toLowerCase()
  const discount = Number(order.discount ?? 0)
  const shipping = Number(order.shippingCost ?? 0)
  const tax = Number(order.taxAmount ?? 0)
  const total = Number(order.total ?? 0)

  return (
    <div className="odv">
      {/* Top header summary */}
      <div className="odv-hero">
        <div>
          <div className="odv-title">
            Order <span>#{order.id}</span>
          </div>
          <div className="odv-meta">
            {order.createdAt ? new Date(order.createdAt).toLocaleString() : '—'}
          </div>
        </div>
        <div className="odv-badges">
          <span className={`status-badge ${statusKey}`}>{order.status || 'Pending'}</span>
          <span className={`status-badge ${payKey === 'paid' ? 'delivered' : payKey === 'failed' ? 'cancelled' : 'pending'}`}>
            Payment: {payStatus}
          </span>
          <Button size="sm" variant="outline" onClick={() => window.print()}>Print</Button>
        </div>
      </div>

      {/* 2-column info cards */}
      <div className="odv-grid">
        <div className="odv-card">
          <h4>Customer &amp; Shipping</h4>
          <dl className="odv-dl">
            <div><dt>Customer</dt><dd>{order.customerName || 'Guest'}</dd></div>
            <div><dt>Email</dt><dd>{order.customerEmail || '—'}</dd></div>
            <div><dt>Address</dt><dd>{order.shippingAddress || '—'}</dd></div>
          </dl>
        </div>

        <div className="odv-card">
          <h4>Payment Summary</h4>
          <dl className="odv-dl">
            <div><dt>Method</dt><dd style={{ textTransform: 'uppercase' }}>{order.paymentMethod || 'COD'}</dd></div>
            <div><dt>Coupon</dt><dd>{order.couponCode || 'None'}</dd></div>
            <div><dt>Subtotal</dt><dd>{money(computedSubtotal)}</dd></div>
            {discount > 0 && <div><dt>Discount</dt><dd className="odv-green">-{money(discount)}</dd></div>}
            <div><dt>Shipping</dt><dd>{shipping === 0 ? <span className="odv-green">Free</span> : money(shipping)}</dd></div>
            {tax > 0 && <div><dt>Tax</dt><dd>{money(tax)}</dd></div>}
            <div className="odv-total-row"><dt>Total</dt><dd>{money(total)}</dd></div>
          </dl>
        </div>
      </div>

      {/* Line items */}
      <div className="odv-card">
        <h4>Items ({items.length})</h4>
        {items.length === 0 ? (
          <p className="odv-muted">No line items found.</p>
        ) : (
          <div className="odv-table-wrap">
            <table className="odv-table">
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
                {items.map((it, idx) => {
                  const pid = it.productId ?? it.ProductId
                  const title = it.title ?? it.Title ?? `Product #${pid}`
                  const size = it.size ?? it.Size
                  const color = it.color ?? it.Color
                  const qty = it.qty ?? it.Qty ?? 0
                  const price = it.unitPrice ?? it.UnitPrice ?? 0
                  return (
                    <tr key={`${pid}-${idx}`}>
                      <td><b>{title}</b></td>
                      <td>
                        <div className="odv-pills">
                          {size && size !== '-' && <span>{size}</span>}
                          {color && color !== '-' && <span>{color}</span>}
                          {(!size || size === '-') && (!color || color === '-') && '—'}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>{qty}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(price)}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b>{money(price * qty)}</b></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Shipping tracking */}
      <form className="odv-card" onSubmit={submitTracking}>
        <h4>Shipping &amp; Tracking</h4>
        <div className="odv-inline">
          <input className="admin-input" placeholder="Carrier (e.g. DHL, TCS, UPS)" value={carrier} onChange={(e) => setCarrier(e.target.value)} />
          <input className="admin-input" placeholder="Tracking Number" value={tracking} onChange={(e) => setTracking(e.target.value)} />
          <Button type="submit" size="sm" variant="secondary" loading={savingTrack}>Save</Button>
        </div>
      </form>

      {/* Order timeline & notes */}
      <div className="odv-card">
        <h4>Timeline &amp; Notes</h4>
        <form className="odv-note-form" onSubmit={submitNote}>
          <textarea
            className="admin-input"
            rows={2}
            placeholder="Add an internal or customer-visible note…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="odv-note-bar">
            <label className="wp-check-sm">
              <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
              <span>Internal note (admin only)</span>
            </label>
            <Button type="submit" size="sm" variant="primary" loading={savingNote} disabled={!note.trim()}>Add Note</Button>
          </div>
        </form>

        {timeline.length === 0 ? (
          <p className="odv-muted" style={{ marginTop: 10 }}>No timeline events yet.</p>
        ) : (
          <ul className="odv-timeline">
            {timeline.map((ev) => (
              <li key={ev.id}>
                <span className={`odv-dot${ev.isInternal ? ' internal' : ''}`} />
                <div className="odv-ev-body">
                  <div className="odv-ev-head">
                    <b>{ev.eventType}</b>
                    {ev.isInternal && <em className="odv-tag">Internal</em>}
                    <small>{new Date(ev.createdAt).toLocaleString()}</small>
                  </div>
                  <p>{ev.description}</p>
                  <small className="odv-ev-by">by {ev.performedBy}</small>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="modal-actions" style={{ padding: '12px 0 0' }}>
        <Button variant="outline" onClick={onClose}>Close</Button>
      </div>
    </div>
  )
}
