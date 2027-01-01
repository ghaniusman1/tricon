import { useEffect, useState } from 'react'
import { getAuditLogs } from '../api/index.js'
import Button from './Button.jsx'
import { formatDateTime } from '../utils/format.js'

export default function AuditLogViewer({ showError }) {
  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [moduleFilter, setModuleFilter] = useState('')
  const [actionFilter, setActionFilter] = useState('')
  const [q, setQ] = useState('')
  const [expanded, setExpanded] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = async (targetPage = page) => {
    setLoading(true)
    try {
      const res = await getAuditLogs({
        module: moduleFilter || undefined,
        actionType: actionFilter || undefined,
        q: q || undefined,
        page: targetPage,
        pageSize: 25,
      })
      setLogs(res?.items || [])
      setTotal(res?.total || 0)
      setPage(res?.page || 1)
      setTotalPages(res?.totalPages || 0)
    } catch (e) {
      showError?.(e.message || 'Failed to load audit logs')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load(1) }, [moduleFilter, actionFilter])

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>Audit Logs &amp; Activity ({total})</h1>
          <p className="admin-subtitle">Immutable history of admin, customer, order, inventory, and catalog events with before/after diffs.</p>
        </div>
        <a href="/api/admin/audit-logs/export" className="ui-btn ui-btn-outline ui-btn-sm" target="_blank" rel="noopener noreferrer">Export CSV ↗</a>
      </div>

      <div className="admin-card">
        <div className="admin-card-header" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input className="admin-input" style={{ maxWidth: 240 }} placeholder="Search actor or description…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load(1)} />
          <select className="admin-input" style={{ maxWidth: 160 }} value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)}>
            <option value="">All Modules</option>
            <option value="Orders">Orders</option>
            <option value="Inventory">Inventory</option>
            <option value="Brands">Brands</option>
            <option value="Products">Products</option>
            <option value="Categories">Categories</option>
            <option value="Coupons">Coupons</option>
          </select>
          <select className="admin-input" style={{ maxWidth: 170 }} value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
            <option value="">All Actions</option>
            <option value="Created">Created</option>
            <option value="Updated">Updated</option>
            <option value="Deleted">Deleted</option>
            <option value="Restored">Restored</option>
            <option value="StockAdjusted">StockAdjusted</option>
            <option value="TrackingUpdated">TrackingUpdated</option>
            <option value="NoteAdded">NoteAdded</option>
          </select>
          <Button size="sm" variant="primary" onClick={() => load(1)}>Apply</Button>
        </div>

        <div className="admin-table-wrap">
          {loading ? <p style={{ padding: '1rem' }}>Loading audit logs…</p> : (
            <table className="admin-table">
              <thead><tr><th>Timestamp</th><th>Actor</th><th>Module</th><th>Action</th><th>Entity</th><th>Description</th><th>Diff</th></tr></thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr><td colSpan={7} className="admin-empty">No audit events recorded yet.</td></tr>
                ) : logs.map((l) => (
                  <tr key={l.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(l.timestamp)}</td>
                    <td><b>{l.actorName}</b><br /><small style={{ color: '#64748b' }}>{l.actorRole} · {l.source}</small></td>
                    <td>{l.module}</td>
                    <td><span className="status-badge processing">{l.actionType}</span></td>
                    <td>{l.entityType} {l.entityId ? `#${l.entityId}` : ''}</td>
                    <td>{l.description}</td>
                    <td>
                      {(l.previousValuesJson || l.newValuesJson) ? (
                        <Button size="sm" variant="ghost" onClick={() => setExpanded(expanded === l.id ? null : l.id)}>
                          {expanded === l.id ? 'Hide' : 'View'}
                        </Button>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {expanded && (() => {
          const item = logs.find((x) => x.id === expanded)
          if (!item) return null
          return (
            <div style={{ padding: 16, borderTop: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <div className="admin-form-row">
                <div><strong>Previous Values</strong><pre style={{ fontSize: '0.78rem', overflow: 'auto', background: '#fff', padding: 10, borderRadius: 8, border: '1px solid #e2e8f0' }}>{item.previousValuesJson || 'null'}</pre></div>
                <div><strong>New Values</strong><pre style={{ fontSize: '0.78rem', overflow: 'auto', background: '#fff', padding: 10, borderRadius: 8, border: '1px solid #e2e8f0' }}>{item.newValuesJson || 'null'}</pre></div>
              </div>
            </div>
          )
        })()}

        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderTop: '1px solid #e2e8f0' }}>
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => load(page - 1)}>‹ Prev</Button>
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Page <b>{page}</b> of <b>{totalPages}</b></span>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => load(page + 1)}>Next ›</Button>
          </div>
        )}
      </div>
    </div>
  )
}
