import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { useSettings } from '../context/SettingsContext.jsx'
import { money, formatDate, formatDateTime } from '../utils/format.js'
import { getOrderTimeline, addOrderNote, updateOrderTracking, updateOrderCustomer, resendOrderConfirmation, refundAdminOrder, getOrderShipments, createOrderShipment, updateShipment } from '../api/index.js'
import Button from './Button.jsx'

export default function OrderDetailView({ order, onClose, onReload, showSuccess, showError }) {
  const { get } = useSettings()
  const [timeline, setTimeline] = useState([])
  const [note, setNote] = useState('')
  const [isInternal, setIsInternal] = useState(true)
  const [savingNote, setSavingNote] = useState(false)
  const [carrier, setCarrier] = useState(order?.carrier || '')
  const [tracking, setTracking] = useState(order?.trackingNumber || '')
  const [savingTrack, setSavingTrack] = useState(false)
  const [editingCust, setEditingCust] = useState(false)
  const [custForm, setCustForm] = useState({ customerName: '', customerEmail: '', shippingAddress: '' })
  const [busyAction, setBusyAction] = useState(false)
  const [shipments, setShipments] = useState([])
  const [showCreateShip, setShowCreateShip] = useState(false)
  const [shipForm, setShipForm] = useState({
    carrier: 'UPS',
    service: 'Ground',
    trackingNumber: '',
    packageWeight: '',
    packageDimensions: '',
    shippingCost: '',
    shippedAt: new Date().toISOString().slice(0, 10),
    estimatedDeliveryAt: '',
    notes: '',
    notifyCustomer: true,
  })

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
      const [list, ships] = await Promise.all([
        getOrderTimeline(orderId),
        getOrderShipments(orderId).catch(() => []),
      ])
      setTimeline(Array.isArray(list) ? list : [])
      setShipments(Array.isArray(ships) ? ships : [])
    } catch {
      setTimeline([])
    }
  }

  useEffect(() => {
    setCarrier(order?.carrier || '')
    setTracking(order?.trackingNumber || '')
    setCustForm({
      customerName: order?.customerName || '',
      customerEmail: order?.customerEmail || '',
      shippingAddress: order?.shippingAddress || '',
    })
    setEditingCust(false)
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

  const buildOrderQr = async () => {
    const params = new URLSearchParams({ order: String(order.id) })
    if (order.customerEmail) params.set('email', order.customerEmail)
    const orderInfoUrl = `${window.location.origin}/order-info?${params.toString()}`
    try {
      return await QRCode.toDataURL(orderInfoUrl, { width: 112, margin: 1 })
    } catch {
      return ''
    }
  }

  const printInvoice = async () => {
    const showQr = get('invoice.show_qr', 'true') !== 'false'
    const qrDataUrl = showQr ? await buildOrderQr() : ''
    const companyName = get('invoice.company_name', '') || get('site.title', 'Tricon Traders')
    const siteTagline = get('site.tagline', '')
    const invoiceLogo = get('invoice.logo_url', '') || get('site.logo_url', '')
    const companyAddress = get('invoice.company_address', '') || get('contact.address', '')
    const companyPhone = get('invoice.company_phone', '') || get('contact.phone', '')
    const companyEmail = get('invoice.company_email', '') || get('contact.email', '')
    const taxId = get('invoice.tax_id', '')
    const prefix = get('invoice.prefix', '')
    const footerNote = get('invoice.footer_note', 'This is a computer-generated invoice and does not require a physical signature or stamp.')
    const thankYou = get('invoice.thank_you', `Thank you for shopping with ${companyName}!`)
    const invLabel = prefix ? `${prefix}${order.id}` : `#${order.id}`

    const win = window.open('', '_blank', 'width=820,height=900')
    if (!win) { window.print(); return }
    const rowsHtml = items.map((it) => {
      const qty = it.qty ?? it.Qty ?? 0
      const price = it.unitPrice ?? it.UnitPrice ?? 0
      const sub = it.subtotal ?? qty * price
      return `<tr>
        <td>${it.title || it.Title || `Product #${it.productId}`}</td>
        <td>${[it.size || it.Size, it.color || it.Color].filter((v) => v && v !== '-').join(' / ') || '—'}</td>
        <td style="text-align:right">${qty}</td>
        <td style="text-align:right">${money(price)}</td>
        <td style="text-align:right"><b>${money(sub)}</b></td>
      </tr>`
    }).join('')
    win.document.write(`<!doctype html><html><head><title>Invoice ${invLabel}</title>
      <style>
        body{font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:32px;max-width:760px;margin:auto}
        .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:16px;margin-bottom:20px;gap:16px}
        .meta{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:24px;background:#f8fafc;padding:16px;border-radius:8px}
        table{width:100%;border-collapse:collapse;margin-bottom:20px}
        th,td{padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:left;font-size:14px}
        th{background:#f1f5f9;font-size:12px;text-transform:uppercase;color:#475569}
        .totals{width:280px;margin-left:auto;font-size:14px}
        .totals div{display:flex;justify-content:space-between;padding:5px 0}
        .totals .grand{border-top:2px solid #0f172a;margin-top:6px;padding-top:8px;font-size:17px;font-weight:800}
      </style></head><body>
      <div class="head">
        <div style="display:flex;align-items:center;gap:12px">
          ${invoiceLogo ? `<img src="${invoiceLogo}" alt="${companyName}" style="max-height:48px;display:block"/>` : ''}
          <div>
            <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#0f172a">${companyName}</div>
            ${siteTagline ? `<div style="font-size:12px;color:#64748b">${siteTagline}</div>` : ''}
            ${companyAddress ? `<div style="font-size:12px;color:#475569;margin-top:2px">${companyAddress}</div>` : ''}
            ${(companyPhone || companyEmail) ? `<div style="font-size:12px;color:#64748b">${[companyPhone, companyEmail].filter(Boolean).join(' · ')}</div>` : ''}
            ${taxId ? `<div style="font-size:12px;color:#64748b">${taxId}</div>` : ''}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:14px">
          <div style="text-align:right">
            <h1 style="margin:0;font-size:22px;letter-spacing:0.04em">INVOICE</h1>
            <div style="font-size:13px;color:#475569;font-weight:600">Invoice ${invLabel} · Order #${order.id}</div>
            <div style="font-size:12px;color:#64748b">${order.createdAt ? formatDateTime(order.createdAt) : ''}</div>
          </div>
          ${qrDataUrl ? `<div style="text-align:center"><img src="${qrDataUrl}" alt="Order QR" style="width:76px;height:76px;border:1px solid #e2e8f0;border-radius:6px;display:block"/><span style="font-size:10px;color:#64748b">Scan Order</span></div>` : ''}
        </div>
      </div>
      <div class="meta">
        <div><b>Bill / Ship To:</b><br/>${order.customerName || 'Guest'}<br/>${order.customerEmail || ''}<br/>${order.shippingAddress || ''}</div>
        <div><b>Payment &amp; Status:</b><br/>Method: ${(order.paymentMethod || 'cod').toUpperCase()}<br/>Payment: ${payStatus}<br/>Order Status: ${order.status || 'Pending'}</div>
      </div>
      <table><thead><tr><th>Item</th><th>Variant</th><th style="text-align:right">Qty</th><th style="text-align:right">Unit Price</th><th style="text-align:right">Subtotal</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <div class="totals">
        <div><span>Subtotal</span><span>${money(computedSubtotal)}</span></div>
        ${discount > 0 ? `<div><span>Discount</span><span>-${money(discount)}</span></div>` : ''}
        <div><span>Shipping</span><span>${shipping === 0 ? 'Free' : money(shipping)}</span></div>
        ${tax > 0 ? `<div><span>Tax</span><span>${money(tax)}</span></div>` : ''}
        <div class="grand"><span>Total</span><span>${money(total)}</span></div>
      </div>
      <div style="margin-top:36px;padding-top:14px;border-top:1px dashed #cbd5e1;text-align:center;color:#64748b;font-size:12px;line-height:1.5">
        <strong>Note:</strong> ${footerNote}<br/>
        ${thankYou}
      </div>
    </body></html>`)
    win.document.close()
    win.focus()
    setTimeout(() => win.print(), 250)
  }

  const printPackingSlip = async () => {
    const showQr = get('invoice.show_qr', 'true') !== 'false'
    const qrDataUrl = showQr ? await buildOrderQr() : ''
    const companyName = get('invoice.company_name', '') || get('site.title', 'Tricon Traders')
    const invoiceLogo = get('invoice.logo_url', '') || get('site.logo_url', '')
    const footerNote = get('invoice.footer_note', 'This is a computer-generated packing slip and does not require a physical signature.')
    const win = window.open('', '_blank', 'width=760,height=840')
    if (!win) { window.print(); return }
    const rowsHtml = items.map((it) => {
      const qty = it.qty ?? it.Qty ?? 0
      return `<tr>
        <td>${it.title || it.Title || `Product #${it.productId}`}${it.brandName ? ` <small style="color:#64748b">(${it.brandName})</small>` : ''}</td>
        <td>${[it.size || it.Size, it.color || it.Color].filter((v) => v && v !== '-').join(' / ') || '—'}</td>
        <td style="text-align:right"><b>${qty}</b></td>
      </tr>`
    }).join('')
    win.document.write(`<!doctype html><html><head><title>Packing Slip #${order.id}</title>
      <style>body{font-family:system-ui,sans-serif;padding:32px;max-width:700px;margin:auto;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{padding:10px;border-bottom:1px solid #e2e8f0;text-align:left}th{background:#f1f5f9;font-size:12px;text-transform:uppercase}</style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:2px solid #0f172a;padding-bottom:14px">
        <div style="display:flex;align-items:center;gap:10px">
          ${invoiceLogo ? `<img src="${invoiceLogo}" alt="${companyName}" style="max-height:42px;display:block"/>` : ''}
          <div>
            <div style="font-size:18px;font-weight:800;color:#0f172a">${companyName}</div>
            <h1 style="margin:2px 0 0;font-size:16px;letter-spacing:0.04em;color:#334155">PACKING SLIP</h1>
            <p style="color:#64748b;margin:2px 0 0;font-size:13px">Order #${order.id} · ${order.createdAt ? formatDate(order.createdAt) : ''}</p>
          </div>
        </div>
        ${qrDataUrl ? `<div style="text-align:center"><img src="${qrDataUrl}" alt="Order QR" style="width:76px;height:76px;border:1px solid #e2e8f0;border-radius:6px;display:block"/><span style="font-size:10px;color:#64748b">Scan Order</span></div>` : ''}
      </div>
      <div style="background:#f8fafc;padding:14px;border-radius:8px;margin-top:12px"><b>Ship To:</b><br/>${order.customerName || 'Guest'}<br/>${order.shippingAddress || '—'}<br/>${order.carrier ? `Carrier: ${order.carrier}` : ''} ${order.trackingNumber ? `· Tracking: ${order.trackingNumber}` : ''}</div>
      <table><thead><tr><th>Item</th><th>Variant</th><th style="text-align:right">Qty</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <div style="margin-top:32px;padding-top:14px;border-top:1px dashed #cbd5e1;text-align:center;color:#64748b;font-size:12px">
        ${footerNote}
      </div>
    </body></html>`)
    win.document.close()
    win.focus()
    setTimeout(() => win.print(), 250)
  }

  const handleResendEmail = async () => {
    setBusyAction(true)
    try {
      const res = await resendOrderConfirmation(order.id)
      showSuccess?.(res?.message || 'Confirmation email sent')
      loadTimeline()
    } catch (e) { showError?.(e.message || 'Failed to resend confirmation') }
    finally { setBusyAction(false) }
  }

  const handleRefund = async () => {
    const reason = window.prompt(`Issue full refund (${money(total)}) for Order #${order.id}? Enter refund reason:`)
    if (reason === null) return
    setBusyAction(true)
    try {
      await refundAdminOrder(order.id, reason)
      showSuccess?.(`Order #${order.id} refunded & stock restored`)
      loadTimeline()
      onReload?.()
    } catch (e) { showError?.(e.message || 'Refund failed') }
    finally { setBusyAction(false) }
  }

  return (
    <div className="odv">
      {/* Top header summary */}
      <div className="odv-hero">
        <div>
          <div className="odv-title">
            Order <span>#{order.id}</span>
          </div>
          <div className="odv-meta">
            {order.createdAt ? formatDateTime(order.createdAt) : '—'}
            {order.transactionId ? ` · Tx: ${order.transactionId}` : ''}
          </div>
        </div>
        <div className="odv-badges" style={{ flexWrap: 'wrap' }}>
          <span className={`status-badge ${statusKey}`}>{order.status || 'Pending'}</span>
          <span className={`status-badge ${payKey === 'paid' ? 'delivered' : payKey === 'refunded' ? 'refunded' : payKey === 'failed' ? 'cancelled' : 'pending'}`}>
            Payment: {payStatus}
          </span>
          <Button size="sm" variant="outline" onClick={printInvoice}>🖨️ Invoice</Button>
          <Button size="sm" variant="outline" onClick={printPackingSlip}>📦 Packing Slip</Button>
          <Button size="sm" variant="outline" onClick={handleResendEmail} disabled={busyAction}>✉️ Resend Email</Button>
          {payStatus !== 'Refunded' && (
            <Button size="sm" variant="danger" onClick={handleRefund} disabled={busyAction}>↩ Refund</Button>
          )}
        </div>
      </div>

      {/* Dashboard-style KPI strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10, marginBottom: 14 }}>
        <div className="admin-card" style={{ padding: 12 }}><small style={{ color: '#64748b' }}>Order Total</small><div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{money(total)}</div></div>
        <div className="admin-card" style={{ padding: 12 }}><small style={{ color: '#64748b' }}>Fulfillment</small><div style={{ fontSize: '1.05rem', fontWeight: 700 }}>{order.fulfillmentStatus || order.status || 'Pending'}</div></div>
        <div className="admin-card" style={{ padding: 12 }}><small style={{ color: '#64748b' }}>Payment ({(order.paymentMethod || 'cod').toUpperCase()})</small><div style={{ fontSize: '1.05rem', fontWeight: 700 }}>{payStatus}</div></div>
        <div className="admin-card" style={{ padding: 12 }}><small style={{ color: '#64748b' }}>Line Items</small><div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{items.length}</div></div>
      </div>

      {/* 2-column info cards */}
      <div className="odv-grid">
        <div className="odv-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <h4 style={{ margin: 0 }}>Customer &amp; Shipping</h4>
            <button type="button" className="admin-btn-sm" onClick={() => setEditingCust(!editingCust)}>{editingCust ? 'Cancel' : 'Edit'}</button>
          </div>
          {editingCust ? (
            <form
              style={{ display: 'grid', gap: 8 }}
              onSubmit={async (e) => {
                e.preventDefault()
                try {
                  await updateOrderCustomer(order.id, custForm)
                  showSuccess?.('Customer details updated')
                  setEditingCust(false)
                  loadTimeline()
                  onReload?.()
                } catch (err) { showError?.(err.message || 'Failed to update customer') }
              }}
            >
              <input className="admin-input" placeholder="Customer Name" value={custForm.customerName} onChange={(e) => setCustForm({ ...custForm, customerName: e.target.value })} required />
              <input className="admin-input" placeholder="Customer Email" value={custForm.customerEmail} onChange={(e) => setCustForm({ ...custForm, customerEmail: e.target.value })} />
              <input className="admin-input" placeholder="Shipping Address" value={custForm.shippingAddress} onChange={(e) => setCustForm({ ...custForm, shippingAddress: e.target.value })} required />
              <Button type="submit" size="sm" variant="primary">Save Customer Info</Button>
            </form>
          ) : (
            <dl className="odv-dl">
              <div><dt>Customer</dt><dd>{order.customerName || 'Guest'}</dd></div>
              <div><dt>Email</dt><dd>{order.customerEmail || '—'}</dd></div>
              <div><dt>Shipping Address</dt><dd>{order.shippingAddress || '—'}</dd></div>
              <div><dt>Fulfillment</dt><dd>{order.fulfillmentStatus || 'Unfulfilled'}</dd></div>
              {order.carrier && <div><dt>Carrier</dt><dd>{order.carrier}</dd></div>}
              {order.trackingNumber && <div><dt>Tracking #</dt><dd><code>{order.trackingNumber}</code></dd></div>}
              {order.shippedAt && <div><dt>Shipped At</dt><dd>{formatDateTime(order.shippedAt)}</dd></div>}
              {order.deliveredAt && <div><dt>Delivered At</dt><dd>{formatDateTime(order.deliveredAt)}</dd></div>}
            </dl>
          )}
        </div>

        <div className="odv-card">
          <h4>Payment Summary</h4>
          <dl className="odv-dl">
            <div><dt>Method</dt><dd style={{ textTransform: 'uppercase' }}>{order.paymentMethod || 'COD'}</dd></div>
            <div><dt>Payment Status</dt><dd>{payStatus}</dd></div>
            {(order.stripePaymentIntentId || order.transactionId) && (
              <div><dt>Transaction ID</dt><dd><code style={{ fontSize: '0.76rem' }}>{order.stripePaymentIntentId || order.transactionId}</code></dd></div>
            )}
            {order.paidAt && <div><dt>Paid At</dt><dd>{formatDateTime(order.paidAt)}</dd></div>}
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

      {/* Shipments & Create Shipment */}
      <div className="odv-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h4 style={{ margin: 0 }}>Shipments ({shipments.length})</h4>
          <Button size="sm" variant="primary" onClick={() => setShowCreateShip(!showCreateShip)}>
            {showCreateShip ? 'Close Form' : '+ Create Shipment'}
          </Button>
        </div>

        {showCreateShip && (
          <form
            style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, marginBottom: 12, display: 'grid', gap: 10 }}
            onSubmit={async (e) => {
              e.preventDefault()
              setBusyAction(true)
              try {
                await createOrderShipment(order.id, {
                  carrier: shipForm.carrier,
                  service: shipForm.service,
                  trackingNumber: shipForm.trackingNumber,
                  packageWeight: Number(shipForm.packageWeight || 0),
                  packageDimensions: shipForm.packageDimensions,
                  shippingCost: Number(shipForm.shippingCost || 0),
                  shippedAt: shipForm.shippedAt ? new Date(shipForm.shippedAt).toISOString() : null,
                  estimatedDeliveryAt: shipForm.estimatedDeliveryAt ? new Date(shipForm.estimatedDeliveryAt).toISOString() : null,
                  notes: shipForm.notes,
                  notifyCustomer: shipForm.notifyCustomer,
                })
                showSuccess?.('Shipment created')
                setShowCreateShip(false)
                setShipForm({ ...shipForm, trackingNumber: '', notes: '' })
                loadTimeline()
                onReload?.()
              } catch (err) {
                showError?.(err.message || 'Failed to create shipment')
              } finally {
                setBusyAction(false)
              }
            }}
          >
            <div className="admin-form-row">
              <div className="wp-field">
                <label>Carrier *</label>
                <select className="admin-input" value={shipForm.carrier} onChange={(e) => setShipForm({ ...shipForm, carrier: e.target.value })}>
                  <option value="UPS">UPS</option>
                  <option value="USPS">USPS</option>
                  <option value="FedEx">FedEx</option>
                  <option value="DHL">DHL</option>
                  <option value="Local Courier">Local Courier</option>
                </select>
              </div>
              <div className="wp-field">
                <label>Service</label>
                <input className="admin-input" placeholder="e.g. Ground, Priority" value={shipForm.service} onChange={(e) => setShipForm({ ...shipForm, service: e.target.value })} />
              </div>
            </div>
            <div className="admin-form-row">
              <div className="wp-field">
                <label>Tracking Number (manual entry)</label>
                <input className="admin-input" placeholder="Enter carrier tracking #" value={shipForm.trackingNumber} onChange={(e) => setShipForm({ ...shipForm, trackingNumber: e.target.value })} />
              </div>
              <div className="wp-field">
                <label>Shipping Cost ($)</label>
                <input type="number" step="0.01" min="0" className="admin-input" placeholder="0.00" value={shipForm.shippingCost} onChange={(e) => setShipForm({ ...shipForm, shippingCost: e.target.value })} />
              </div>
            </div>
            <div className="admin-form-row">
              <div className="wp-field">
                <label>Package Weight (lbs)</label>
                <input type="number" step="0.1" min="0" className="admin-input" placeholder="0.0" value={shipForm.packageWeight} onChange={(e) => setShipForm({ ...shipForm, packageWeight: e.target.value })} />
              </div>
              <div className="wp-field">
                <label>Dimensions (L×W×H in)</label>
                <input className="admin-input" placeholder="e.g. 12x8x4" value={shipForm.packageDimensions} onChange={(e) => setShipForm({ ...shipForm, packageDimensions: e.target.value })} />
              </div>
            </div>
            <div className="admin-form-row">
              <div className="wp-field">
                <label>Ship Date</label>
                <input type="date" className="admin-input" value={shipForm.shippedAt} onChange={(e) => setShipForm({ ...shipForm, shippedAt: e.target.value })} />
              </div>
              <div className="wp-field">
                <label>Estimated Delivery</label>
                <input type="date" className="admin-input" value={shipForm.estimatedDeliveryAt} onChange={(e) => setShipForm({ ...shipForm, estimatedDeliveryAt: e.target.value })} />
              </div>
            </div>
            <label className="wp-check-sm">
              <input type="checkbox" checked={shipForm.notifyCustomer} onChange={(e) => setShipForm({ ...shipForm, notifyCustomer: e.target.checked })} />
              <span>Email tracking details to customer</span>
            </label>
            <div>
              <Button type="submit" size="sm" variant="primary" loading={busyAction}>Create Shipment</Button>
            </div>
          </form>
        )}

        {shipments.length === 0 ? (
          <p className="odv-muted">No shipments created yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {shipments.map((s) => (
              <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: 10, border: '1px solid #e2e8f0', borderRadius: 8, background: '#fff' }}>
                <div>
                  <b>{s.carrier}</b> ({s.service}) {s.trackingNumber ? `· Tracking: ${s.trackingNumber}` : ''}
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    {s.packageWeight > 0 ? `${s.packageWeight} lbs · ` : ''}
                    {s.packageDimensions ? `${s.packageDimensions} · ` : ''}
                    {s.estimatedDeliveryAt ? `Est: ${formatDate(s.estimatedDeliveryAt)}` : ''}
                  </div>
                </div>
                <select
                  className="admin-status-select"
                  value={s.status}
                  onChange={async (e) => {
                    try {
                      await updateShipment(s.id, { status: e.target.value })
                      showSuccess?.('Shipment status updated')
                      loadTimeline()
                      onReload?.()
                    } catch (err) { showError?.(err.message || 'Failed to update shipment') }
                  }}
                >
                  <option value="Shipped">Shipped</option>
                  <option value="InTransit">In Transit</option>
                  <option value="OutForDelivery">Out for Delivery</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Exception">Exception</option>
                  <option value="Returned">Returned</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick legacy tracking bar */}
      <form className="odv-card" onSubmit={submitTracking}>
        <h4>Quick Tracking Update</h4>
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
                    <small>{formatDateTime(ev.createdAt)}</small>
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
