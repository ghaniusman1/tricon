import { useEffect, useState } from 'react'
import { getAdminPayments } from '../api/index.js'
import Button from './Button.jsx'
import GridPagination, { paginate } from './GridPagination.jsx'
import { money, formatDate } from '../utils/format.js'

export default function PaymentsManager({ showError }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [methodFilter, setMethodFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const load = async () => {
    setLoading(true)
    try {
      const list = await getAdminPayments()
      setRows(Array.isArray(list) ? list : [])
    } catch (e) {
      showError?.(e.message || 'Failed to load payments')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const filtered = rows.filter((r) => {
    if (methodFilter !== 'all' && r.method?.toLowerCase() !== methodFilter) return false
    if (statusFilter !== 'all' && r.status?.toLowerCase() !== statusFilter) return false
    const q = search.trim().toLowerCase()
    if (q && !String(r.orderId).includes(q) && !(r.customerName || '').toLowerCase().includes(q) && !(r.transactionId || '').toLowerCase().includes(q)) return false
    return true
  })

  const totalPaid = rows.filter((r) => r.status === 'Paid').reduce((s, r) => s + (Number(r.amount) || 0), 0)
  const totalPending = rows.filter((r) => r.status === 'Pending' && r.orderStatus !== 'Cancelled').reduce((s, r) => s + (Number(r.amount) || 0), 0)
  const stripeCount = rows.filter((r) => r.method?.toLowerCase() === 'stripe').length

  const exportCsv = () => {
    const csvRows = [
      ['OrderId', 'TransactionId', 'Customer', 'Email', 'Method', 'PaymentStatus', 'OrderStatus', 'Amount', 'Date'],
      ...filtered.map((r) => [r.orderId, r.transactionId, r.customerName, r.customerEmail, r.method, r.status, r.orderStatus, r.amount, r.createdAt]),
    ]
    const csv = csvRows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    a.download = `tricon-payments-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
  }

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>Payments &amp; Transactions ({rows.length})</h1>
          <p className="admin-subtitle">Monitor Stripe &amp; Cash on Delivery transactions, payment statuses, and reconciliation.</p>
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={filtered.length === 0}>Export CSV</Button>
      </div>

      <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#059669' }}>Collected (Paid)</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#059669' }}>{money(totalPaid)}</div></div>
        <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#d97706' }}>Pending Collection</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#d97706' }}>{money(totalPending)}</div></div>
        <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#2563eb' }}>Stripe Transactions</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#2563eb' }}>{stripeCount}</div></div>
        <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Total Transactions</small><div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{rows.length}</div></div>
      </div>

      <div className="admin-card">
        <div className="admin-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <h3 style={{ margin: 0 }}>Transactions ({filtered.length})</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="admin-input" style={{ maxWidth: 230 }} placeholder="Search order #, customer, tx ID…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="admin-input" style={{ maxWidth: 140 }} value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)}>
              <option value="all">All Methods</option>
              <option value="stripe">Stripe</option>
              <option value="cod">COD</option>
            </select>
            <select className="admin-input" style={{ maxWidth: 140 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Order</th><th>Transaction Ref</th><th>Customer</th><th>Method</th><th>Amount</th><th>Status</th><th>Date</th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="admin-empty">Loading transactions…</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="admin-empty">No matching transactions</td></tr>
              ) : paginate(filtered, page, 10).rows.map((r) => (
                <tr key={r.orderId}>
                  <td><b>#{r.orderId}</b></td>
                  <td><code style={{ fontSize: '0.78rem', background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>{r.transactionId}</code></td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.customerName}</div>
                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{r.customerEmail}</div>
                  </td>
                  <td style={{ textTransform: 'uppercase', fontWeight: 600, fontSize: '0.82rem' }}>{r.method}</td>
                  <td><b>{money(r.amount)}</b></td>
                  <td><span className={`status-badge ${r.status === 'Paid' ? 'delivered' : r.status === 'Failed' ? 'cancelled' : 'pending'}`}>{r.status}</span></td>
                  <td style={{ fontSize: '0.82rem', color: '#64748b' }}>{formatDate(r.paidAt || r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <GridPagination total={filtered.length} page={page} onPageChange={setPage} />
      </div>
    </div>
  )
}
