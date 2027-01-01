import { useEffect, useState } from 'react'
import { getAdminSupport, updateAdminSupport, deleteAdminSupport } from '../api/index.js'
import Button from './Button.jsx'
import GridPagination, { paginate } from './GridPagination.jsx'
import { formatDate, formatDateTime } from '../utils/format.js'

const TYPE_LABELS = {
  dispute: 'Dispute',
  contact: 'Contact',
  seller_application: 'Seller App',
}

export default function SupportInbox({ showSuccess, showError }) {
  const [items, setItems] = useState([])
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const [adminNotes, setAdminNotes] = useState('')
  const [newStatus, setNewStatus] = useState('Open')
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await getAdminSupport({
        type: typeFilter || undefined,
        status: statusFilter || undefined,
      })
      setItems(Array.isArray(res) ? res : [])
    } catch (e) {
      showError?.(e.message || 'Failed to load support inbox')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [typeFilter, statusFilter])

  const openItem = (item) => {
    setSelected(item)
    setNewStatus(item.status || 'Open')
    setAdminNotes(item.adminNotes || '')
  }

  const saveUpdate = async (e) => {
    e.preventDefault()
    if (!selected) return
    setSaving(true)
    try {
      await updateAdminSupport(selected.id, { status: newStatus, adminNotes })
      showSuccess?.('Submission updated')
      setSelected(null)
      load()
    } catch (err) {
      showError?.(err.message || 'Failed to update submission')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id) => {
    if (!window.confirm('Delete this submission?')) return
    try {
      await deleteAdminSupport(id)
      showSuccess?.('Submission deleted')
      if (selected?.id === id) setSelected(null)
      load()
    } catch (err) {
      showError?.(err.message || 'Failed to delete submission')
    }
  }

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header">
        <div>
          <h1>Support &amp; Disputes ({items.length})</h1>
          <p className="admin-subtitle">Review customer disputes, contact messages, and seller applications.</p>
        </div>
      </div>

      {selected && (
        <form onSubmit={saveUpdate} className="admin-card wp-menu-editor">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <h3 style={{ margin: 0 }}>#{selected.id} — {TYPE_LABELS[selected.type] || selected.type}</h3>
            <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>Close</Button>
          </div>
          <div className="admin-view-details">
            <p><strong>From</strong>{selected.name || '—'} ({selected.email})</p>
            <p><strong>Order Ref</strong>{selected.orderRef || '—'}</p>
            <p><strong>Reason</strong>{selected.reason || '—'}</p>
            <p><strong>Submitted</strong>{formatDateTime(selected.createdAt)}</p>
          </div>
          <div className="wp-field">
            <label>Message / Details</label>
            <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0', whiteSpace: 'pre-wrap' }}>{selected.message}</div>
          </div>
          <div className="admin-form-row">
            <div className="wp-field">
              <label>Status</label>
              <select className="admin-input" value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                <option value="Open">Open</option>
                <option value="InReview">In Review</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
            <div className="wp-field">
              <label>Admin Notes</label>
              <input className="admin-input" value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} placeholder="Internal resolution notes…" />
            </div>
          </div>
          <div className="admin-form-actions">
            <Button variant="danger" size="sm" onClick={() => remove(selected.id)}>Delete</Button>
            <Button type="submit" variant="primary" size="sm" loading={saving}>Save Update</Button>
          </div>
        </form>
      )}

      <div className="admin-card">
        <div className="admin-card-header" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select className="admin-input" style={{ maxWidth: 180 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">All Types</option>
            <option value="dispute">Disputes</option>
            <option value="contact">Contact Messages</option>
            <option value="seller_application">Seller Applications</option>
          </select>
          <select className="admin-input" style={{ maxWidth: 160 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="Open">Open</option>
            <option value="InReview">In Review</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
          </select>
        </div>

        <div className="admin-table-wrap">
          {loading ? <p style={{ padding: '1rem' }}>Loading submissions…</p> : (
            <table className="admin-table">
              <thead><tr><th>#</th><th>Type</th><th>From</th><th>Order</th><th>Reason</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead>
              <tbody>
                {items.length === 0 ? (
                  <tr><td colSpan={8} className="admin-empty">No submissions yet.</td></tr>
                ) : paginate(items, page, 10).rows.map((it) => (
                  <tr key={it.id}>
                    <td>#{it.id}</td>
                    <td>{TYPE_LABELS[it.type] || it.type}</td>
                    <td><b>{it.name || '—'}</b><br /><small style={{ color: '#64748b' }}>{it.email}</small></td>
                    <td>{it.orderRef ? `#${it.orderRef}` : '—'}</td>
                    <td>{it.reason || '—'}</td>
                    <td><span className={`status-badge ${it.status === 'Resolved' ? 'delivered' : it.status === 'Closed' ? 'cancelled' : 'pending'}`}>{it.status}</span></td>
                    <td>{formatDate(it.createdAt)}</td>
                    <td>
                      <Button size="sm" variant="outline" onClick={() => openItem(it)}>Review</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <GridPagination total={items.length} page={page} onPageChange={setPage} />
      </div>
    </div>
  )
}
