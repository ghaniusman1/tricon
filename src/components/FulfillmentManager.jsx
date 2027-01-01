import { useEffect, useState } from 'react'
import { getFulfillmentOverview, bulkUpdateFulfillment } from '../api/index.js'
import Button from './Button.jsx'
import GridPagination, { paginate } from './GridPagination.jsx'
import { money, formatDate } from '../utils/format.js'

const STATUS_TABS = [
  ['all', 'All'],
  ['Unfulfilled', 'Unfulfilled'],
  ['Processing', 'Processing'],
  ['ReadyToShip', 'Ready to Ship'],
  ['Shipped', 'Shipped'],
  ['InTransit', 'In Transit'],
  ['Delivered', 'Delivered'],
  ['FailedDelivery', 'Failed Delivery'],
  ['Returned', 'Returned'],
]

export default function FulfillmentManager({ onOpenOrder, showSuccess, showError }) {
  const [data, setData] = useState({ analytics: {}, courierReport: [], orders: [] })
  const [status, setStatus] = useState('all')
  const [courierFilter, setCourierFilter] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [page, setPage] = useState(1)
  const [courierPage, setCourierPage] = useState(1)
  const [bulkStatus, setBulkStatus] = useState('ReadyToShip')
  const [loading, setLoading] = useState(true)

  const load = async (st = status, f = from, t = to) => {
    setLoading(true)
    try {
      const res = await getFulfillmentOverview({ status: st, from: f, to: t })
      setData(res || { analytics: {}, orders: [] })
    } catch (e) {
      showError?.(e.message || 'Failed to load fulfillment data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load(status, from, to) }, [status])

  const courierReport = data.courierReport || []

  const filtered = (data.orders || []).filter((o) => {
    if (courierFilter !== 'all' && (o.carrier || '').toLowerCase() !== courierFilter.toLowerCase()) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return String(o.id).includes(q)
      || (o.customerName || '').toLowerCase().includes(q)
      || (o.trackingNumber || '').toLowerCase().includes(q)
      || (o.carrier || '').toLowerCase().includes(q)
  })

  const a = data.analytics || {}

  const exportCourierCsv = () => {
    const rows = [
      ['Courier', 'Orders', 'Shipments', 'InTransit', 'Delivered', 'Exceptions', 'DeliveryRate(%)', 'AvgDeliveryHours', 'ShippingCost', 'OrderValue'],
      ...courierReport.map((c) => [c.carrier, c.totalOrders, c.totalShipments, c.inTransit, c.delivered, c.exceptions, c.deliveryRate, c.avgDeliveryHours, c.totalShippingCost, c.orderValue]),
    ]
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    link.download = `tricon-courier-report-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
  }

  const exportCsv = () => {
    const rows = [
      ['Order#', 'Customer', 'Date', 'PaymentStatus', 'FulfillmentStatus', 'Carrier', 'TrackingNumber', 'ShippedAt', 'DeliveredAt', 'ShippingCost', 'Total'],
      ...filtered.map((o) => [o.id, o.customerName, o.createdAt, o.paymentStatus, o.fulfillmentStatus, o.carrier || '', o.trackingNumber || '', o.shippedAt || '', o.deliveredAt || '', o.shippingCost, o.total]),
    ]
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    link.download = `tricon-fulfillment-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
  }

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>Logistics, Couriers &amp; Fulfillment</h1>
          <p className="admin-subtitle">Manage shipments, courier assignments, tracking numbers, delivery performance, and logistics reports.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="admin-input" style={{ width: 165 }} value={courierFilter} onChange={(e) => { setCourierFilter(e.target.value); setPage(1) }} aria-label="Filter by courier">
            <option value="all">All Couriers</option>
            {courierReport.map((c) => <option key={c.carrier} value={c.carrier}>{c.carrier} ({c.totalOrders})</option>)}
          </select>
          <input type="date" className="admin-input" style={{ width: 145 }} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <input type="date" className="admin-input" style={{ width: 145 }} value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          <Button size="sm" variant="primary" onClick={() => load(status, from, to)} loading={loading}>Filter</Button>
          <Button size="sm" variant="outline" onClick={exportCsv} disabled={filtered.length === 0}>Export CSV</Button>
        </div>
      </div>

      {/* Shipping Analytics KPIs */}
      <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
        <div className="admin-card" style={{ padding: 14 }}><small style={{ color: '#64748b' }}>Total Shipments</small><div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{a.totalShipments ?? 0}</div></div>
        <div className="admin-card" style={{ padding: 14 }}><small style={{ color: '#d97706' }}>Pending Fulfillment</small><div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#d97706' }}>{a.pendingShipments ?? 0}</div></div>
        <div className="admin-card" style={{ padding: 14 }}><small style={{ color: '#2563eb' }}>Shipped / In Transit</small><div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#2563eb' }}>{a.shippedOrders ?? 0}</div></div>
        <div className="admin-card" style={{ padding: 14 }}><small style={{ color: '#059669' }}>Delivered</small><div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#059669' }}>{a.deliveredOrders ?? 0}</div></div>
        <div className="admin-card" style={{ padding: 14 }}><small style={{ color: '#dc2626' }}>Exceptions / Returned</small><div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#dc2626' }}>{a.failedDeliveries ?? 0}</div></div>
        <div className="admin-card" style={{ padding: 14 }}><small style={{ color: '#64748b' }}>Avg Fulfillment / Delivery</small><div style={{ fontSize: '1.05rem', fontWeight: 700 }}>{a.avgFulfillmentHours ?? 0}h / {a.avgDeliveryHours ?? 0}h</div></div>
        <div className="admin-card" style={{ padding: 14 }}><small style={{ color: '#64748b' }}>Shipping Revenue / Cost</small><div style={{ fontSize: '1.05rem', fontWeight: 700 }}>{money(a.shippingRevenue ?? 0)} / {money(a.totalShippingCost ?? 0)}</div></div>
      </div>

      {/* Status Filter Pills */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {STATUS_TABS.map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            className={`admin-btn-sm${status === k ? ' active' : ''}`}
            style={status === k ? { background: '#0f172a', color: '#fff', borderColor: '#0f172a' } : undefined}
            onClick={() => setStatus(k)}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="admin-card">
        <div className="admin-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <h3 style={{ margin: 0 }}>Fulfillment Queue ({filtered.length})</h3>
          <input className="admin-input" style={{ maxWidth: 250 }} placeholder="Search order #, customer, tracking…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        {selectedIds.length > 0 && (
          <div style={{ padding: '10px 20px', background: '#eff6ff', borderBottom: '1px solid #bfdbfe', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <b>{selectedIds.length} selected</b>
            <select className="admin-input" style={{ maxWidth: 180 }} value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)}>
              {STATUS_TABS.filter(([k]) => k !== 'all').map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
            </select>
            <Button
              size="sm"
              variant="primary"
              onClick={async () => {
                try {
                  await bulkUpdateFulfillment(selectedIds, bulkStatus)
                  showSuccess?.(`Updated ${selectedIds.length} order(s) to ${bulkStatus}`)
                  setSelectedIds([])
                  load(status, from, to)
                } catch (e) { showError?.(e.message || 'Bulk update failed') }
              }}
            >
              Apply Fulfillment Status
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>Clear</Button>
          </div>
        )}

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: 32 }}>
                  <input type="checkbox" checked={filtered.length > 0 && selectedIds.length === filtered.length} onChange={(e) => setSelectedIds(e.target.checked ? filtered.map((o) => o.id) : [])} aria-label="Select all fulfillment rows" />
                </th>
                <th>Order #</th><th>Customer</th><th>Payment</th><th>Fulfillment</th><th>Carrier &amp; Tracking</th><th>Shipped</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="admin-empty">Loading fulfillment queue…</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="admin-empty">No matching orders</td></tr>
              ) : paginate(filtered, page, 10).rows.map((o) => (
                <tr key={o.id}>
                  <td>
                    <input type="checkbox" checked={selectedIds.includes(o.id)} onChange={(e) => setSelectedIds((p) => e.target.checked ? [...p, o.id] : p.filter((x) => x !== o.id))} aria-label={`Select order ${o.id}`} />
                  </td>
                  <td><b>#{o.id}</b><div style={{ fontSize: '0.76rem', color: '#64748b' }}>{o.itemCount} item(s)</div></td>
                  <td><b>{o.customerName}</b><div style={{ fontSize: '0.76rem', color: '#64748b' }}>{formatDate(o.createdAt)}</div></td>
                  <td><span className={`status-badge ${o.paymentStatus === 'Paid' ? 'delivered' : o.paymentStatus === 'Refunded' ? 'cancelled' : 'pending'}`}>{o.paymentStatus}</span></td>
                  <td><span className={`status-badge ${o.fulfillmentStatus === 'Delivered' ? 'delivered' : o.fulfillmentStatus === 'FailedDelivery' || o.fulfillmentStatus === 'Returned' ? 'cancelled' : 'pending'}`}>{o.fulfillmentStatus}</span></td>
                  <td>
                    {o.carrier || o.trackingNumber ? (
                      <div><b>{o.carrier || 'Carrier'}</b><div style={{ fontSize: '0.78rem', color: '#2563eb' }}>{o.trackingNumber || 'No tracking'}</div></div>
                    ) : <span style={{ color: '#94a3b8' }}>Not shipped</span>}
                  </td>
                  <td style={{ fontSize: '0.8rem', color: '#64748b' }}>{formatDate(o.shippedAt)}</td>
                  <td>
                    <Button size="sm" variant="outline" onClick={() => onOpenOrder?.(o.id)}>Ship / Manage</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <GridPagination total={filtered.length} page={page} onPageChange={setPage} />
      </div>

      {/* Courier Performance & Logistics Report */}
      <div className="admin-card" style={{ marginTop: 18 }}>
        <div className="admin-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 style={{ margin: 0 }}>Courier Performance &amp; Logistics Report ({courierReport.length})</h3>
          </div>
          <Button size="sm" variant="outline" onClick={exportCourierCsv} disabled={courierReport.length === 0}>Export Courier Report CSV</Button>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Courier</th>
                <th>Orders</th>
                <th>Shipments</th>
                <th>In Transit</th>
                <th>Delivered</th>
                <th>Exceptions</th>
                <th>Delivery Rate</th>
                <th>Avg Delivery</th>
                <th>Shipping Cost</th>
                <th>Order Value</th>
              </tr>
            </thead>
            <tbody>
              {courierReport.length === 0 ? (
                <tr><td colSpan={10} className="admin-empty">No courier shipments recorded yet. Assign a courier when updating order status or creating a shipment.</td></tr>
              ) : paginate(courierReport, courierPage, 10).rows.map((c) => (
                <tr key={c.carrier}>
                  <td><b>{c.carrier}</b></td>
                  <td>{c.totalOrders}</td>
                  <td>{c.totalShipments}</td>
                  <td><span className="status-badge shipped">{c.inTransit}</span></td>
                  <td><span className="status-badge delivered">{c.delivered}</span></td>
                  <td>{c.exceptions > 0 ? <span className="status-badge cancelled">{c.exceptions}</span> : <span style={{ color: '#94a3b8' }}>0</span>}</td>
                  <td><b>{c.deliveryRate}%</b></td>
                  <td>{c.avgDeliveryHours > 0 ? `${c.avgDeliveryHours}h` : '—'}</td>
                  <td>{money(c.totalShippingCost)}</td>
                  <td><b>{money(c.orderValue)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <GridPagination total={courierReport.length} page={courierPage} onPageChange={setCourierPage} />
      </div>
    </div>
  )
}
