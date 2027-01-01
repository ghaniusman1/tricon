import { useEffect, useState } from 'react'
import { getAdminReports } from '../api/index.js'
import Button from './Button.jsx'
import { money } from '../utils/format.js'

const PRESETS = [
  ['all', 'All Time'],
  ['today', 'Today'],
  ['yesterday', 'Yesterday'],
  ['7d', 'Last 7 Days'],
  ['30d', 'Last 30 Days'],
  ['90d', 'Last 90 Days'],
  ['month', 'This Month'],
  ['year', 'This Year'],
]

function presetRange(key) {
  const now = new Date()
  const fmt = (d) => d.toISOString().slice(0, 10)
  if (key === 'today') return [fmt(now), fmt(now)]
  if (key === 'yesterday') { const y = new Date(now); y.setDate(y.getDate() - 1); return [fmt(y), fmt(y)] }
  if (key === '7d') { const s = new Date(now); s.setDate(s.getDate() - 6); return [fmt(s), fmt(now)] }
  if (key === '30d') { const s = new Date(now); s.setDate(s.getDate() - 29); return [fmt(s), fmt(now)] }
  if (key === '90d') { const s = new Date(now); s.setDate(s.getDate() - 89); return [fmt(s), fmt(now)] }
  if (key === 'month') return [fmt(new Date(now.getFullYear(), now.getMonth(), 1)), fmt(now)]
  if (key === 'year') return [fmt(new Date(now.getFullYear(), 0, 1)), fmt(now)]
  return ['', '']
}

export default function ReportsManager({ showError }) {
  const [data, setData] = useState(null)
  const [preset, setPreset] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async (f = from, t = to) => {
    setLoading(true)
    try {
      const res = await getAdminReports({ from: f, to: t })
      setData(res)
    } catch (e) {
      showError?.(e.message || 'Failed to load reports')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load('', '') }, [])

  const applyPreset = (key) => {
    setPreset(key)
    const [f, t] = presetRange(key)
    setFrom(f)
    setTo(t)
    load(f, t)
  }

  const exportCsv = () => {
    if (!data) return
    const rows = [
      ['Section', 'Metric', 'Value'],
      ['Sales', 'Gross Revenue', data.sales.grossRevenue ?? data.sales.totalRevenue],
      ['Sales', 'Refunded Amount', data.sales.refundedAmount ?? 0],
      ['Sales', 'Net Revenue', data.sales.totalRevenue],
      ['Sales', 'Total Orders', data.sales.totalOrders],
      ['Sales', 'Active Orders', data.sales.activeOrders],
      ['Sales', 'Cancelled Orders', data.sales.cancelledOrders],
      ['Sales', 'Refunded Orders', data.sales.refundedOrders ?? 0],
      ['Sales', 'Discounts Given', data.sales.totalDiscounts],
      ['Sales', 'Shipping Collected', data.sales.totalShipping],
      ['Sales', 'Tax Collected', data.sales.totalTax],
      ['Sales', 'Average Order Value', data.sales.avgOrderValue],
      ['Customers', 'New Customers (1 order)', data.customers?.newCustomers ?? 0],
      ['Customers', 'Returning Customers (2+ orders)', data.customers?.returningCustomers ?? 0],
      ['Stock', 'Total Products', data.stock.totalProducts],
      ['Stock', 'Total Units in Stock', data.stock.totalUnits],
      ['Stock', 'Stock Retail Value', data.stock.stockValue],
      ...(data.brands || []).map((b) => ['Brands', `${b.brand} (${b.units} units)`, b.revenue]),
      ...data.payments.byMethod.map((m) => ['Payments by Method', `${m.method.toUpperCase()} (${m.orders} orders)`, m.totalAmount]),
      ...data.payments.byStatus.map((s) => ['Payments by Status', `${s.status} (${s.count} orders)`, s.amount]),
    ]
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    a.download = `tricon-report-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
  }

  const s = data?.sales || {}
  const st = data?.stock || {}
  const pay = data?.payments || { byMethod: [], byStatus: [] }
  const brands = data?.brands || []
  const cust = data?.customers || { newCustomers: 0, returningCustomers: 0, topCustomers: [] }
  const daily = (s.dailySeries || []).slice(-14)
  const maxDaily = Math.max(1, ...daily.map((d) => Number(d.revenue) || 0))
  const maxBrandRev = Math.max(1, ...brands.map((b) => Number(b.revenue) || 0))

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>Business Analytics &amp; Reports</h1>
          <p className="admin-subtitle">Gross &amp; net revenue, refunds, taxes, shipping, brand performance, customer retention, and stock valuation.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="admin-input" style={{ width: 150 }} value={preset} onChange={(e) => applyPreset(e.target.value)} aria-label="Date preset">
            {PRESETS.map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
          </select>
          <input type="date" className="admin-input" style={{ width: 145 }} value={from} onChange={(e) => { setPreset('custom'); setFrom(e.target.value) }} aria-label="From date" />
          <input type="date" className="admin-input" style={{ width: 145 }} value={to} onChange={(e) => { setPreset('custom'); setTo(e.target.value) }} aria-label="To date" />
          <Button variant="primary" size="sm" onClick={() => load(from, to)} loading={loading}>Apply</Button>
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data}>Export CSV</Button>
        </div>
      </div>

      {loading && !data ? (
        <div className="admin-card" style={{ padding: 24 }}>Loading reports…</div>
      ) : data && (
        <>
          <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Gross Revenue</small><div style={{ fontSize: '1.45rem', fontWeight: 700 }}>{money(s.grossRevenue ?? s.totalRevenue ?? 0)}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#059669' }}>Net Revenue</small><div style={{ fontSize: '1.45rem', fontWeight: 700, color: '#059669' }}>{money(s.totalRevenue || 0)}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#dc2626' }}>Refunds ({s.refundedOrders || 0})</small><div style={{ fontSize: '1.45rem', fontWeight: 700, color: '#dc2626' }}>{money(s.refundedAmount || 0)}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#2563eb' }}>Avg Order Value</small><div style={{ fontSize: '1.45rem', fontWeight: 700, color: '#2563eb' }}>{money(s.avgOrderValue || 0)}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Tax &amp; Shipping</small><div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{money(s.totalTax || 0)} / {money(s.totalShipping || 0)}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Stock Valuation ({st.totalUnits || 0})</small><div style={{ fontSize: '1.45rem', fontWeight: 700 }}>{money(st.stockValue || 0)}</div></div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            <div className="admin-card">
              <div className="admin-card-header"><h3>Daily Sales Trend</h3></div>
              <div style={{ padding: '14px 20px 18px' }}>
                {daily.length === 0 ? (
                  <p className="admin-empty">No sales data for the selected range.</p>
                ) : (
                  <svg viewBox="0 0 420 155" style={{ width: '100%', height: 170, display: 'block', overflow: 'visible' }}>
                    {daily.map((d, i) => {
                      const slot = 400 / Math.max(1, daily.length)
                      const bw = Math.min(28, Math.max(10, slot - 8))
                      const x = 10 + i * slot + (slot - bw) / 2
                      const h = Math.max(4, (Number(d.revenue) / maxDaily) * 100)
                      const y = 122 - h
                      return (
                        <g key={d.date}>
                          <rect x={x} y={y} width={bw} height={h} rx="4" fill="#2563eb" />
                          <text x={x + bw / 2} y="142" textAnchor="middle" fill="#64748b" fontSize="9">{d.date.slice(5)}</text>
                        </g>
                      )
                    })}
                  </svg>
                )}
              </div>
            </div>

            <div className="admin-card">
              <div className="admin-card-header"><h3>Revenue by Brand</h3></div>
              <div className="admin-chart-container">
                {brands.length === 0 ? (
                  <p className="admin-empty">No brand sales data yet.</p>
                ) : brands.slice(0, 8).map((b) => (
                  <div key={b.brand} className="admin-bar-row">
                    <span className="admin-bar-label">{b.brand} ({b.units})</span>
                    <div className="admin-bar-track"><div className="admin-bar-fill" style={{ width: `${(b.revenue / maxBrandRev) * 100}%` }} /></div>
                    <span className="admin-bar-value">{money(b.revenue)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            <div className="admin-card">
              <div className="admin-card-header"><h3>Payments by Method</h3></div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Method</th><th>Orders</th><th>Paid</th><th>Pending</th><th>Total</th></tr></thead>
                  <tbody>
                    {pay.byMethod.length === 0 ? (
                      <tr><td colSpan={5} className="admin-empty">No payment data</td></tr>
                    ) : pay.byMethod.map((m) => (
                      <tr key={m.method}>
                        <td><b style={{ textTransform: 'uppercase' }}>{m.method}</b></td>
                        <td>{m.orders}</td>
                        <td style={{ color: '#059669', fontWeight: 600 }}>{money(m.paidAmount)}</td>
                        <td style={{ color: '#d97706' }}>{money(m.pendingAmount)}</td>
                        <td><b>{money(m.totalAmount)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <h3>Customer Retention ({cust.newCustomers} New · {cust.returningCustomers} Returning)</h3>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Top Customers</th><th>Orders</th><th>Total Spent</th></tr></thead>
                  <tbody>
                    {(cust.topCustomers || []).length === 0 ? (
                      <tr><td colSpan={3} className="admin-empty">No customer orders in range</td></tr>
                    ) : cust.topCustomers.slice(0, 6).map((c) => (
                      <tr key={c.key}>
                        <td>
                          <div><b>{c.name || 'Guest'}</b></div>
                          <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{c.email}</div>
                        </td>
                        <td>{c.orders}</td>
                        <td><b>{money(c.spent)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            <div className="admin-card">
              <div className="admin-card-header"><h3>Top Selling Products</h3></div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Product</th><th>Sold</th><th>Stock</th><th>Est. Revenue</th></tr></thead>
                  <tbody>
                    {(st.topProducts || []).map((p) => (
                      <tr key={p.id}>
                        <td><b>{p.title}</b></td>
                        <td>{p.sold}</td>
                        <td>{p.stock}</td>
                        <td><b>{money(p.revenue)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="admin-card">
              <div className="admin-card-header"><h3>Low &amp; Out of Stock Alert ({(st.lowStockCount || 0) + (st.outOfStockCount || 0)})</h3></div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Product</th><th>Stock</th><th>Price</th></tr></thead>
                  <tbody>
                    {[...(st.outOfStock || []), ...(st.lowStock || [])].length === 0 ? (
                      <tr><td colSpan={3} className="admin-empty">All products well stocked</td></tr>
                    ) : [...(st.outOfStock || []), ...(st.lowStock || [])].slice(0, 15).map((p) => (
                      <tr key={p.id}>
                        <td><b>{p.title}</b></td>
                        <td><span className={`status-badge ${p.stock <= 0 ? 'cancelled' : 'pending'}`}>{p.stock <= 0 ? 'Out of Stock' : `${p.stock} left`}</span></td>
                        <td>{money(p.price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
