import { useEffect, useState } from 'react'
import { getInventoryOverview, getStockMovements, adjustInventoryStock, bulkAdjustInventory } from '../api/index.js'
import Button from './Button.jsx'
import GridPagination, { paginate } from './GridPagination.jsx'
import { money, formatDateTime } from '../utils/format.js'

export default function InventoryManager({ showSuccess, showError }) {
  const [data, setData] = useState({ items: [], summary: { totalProducts: 0, outOfStock: 0, lowStock: 0, totalUnits: 0 } })
  const [movements, setMovements] = useState([])
  const [view, setView] = useState('stock') // stock | ledger
  const [lowOnly, setLowOnly] = useState(false)
  const [q, setQ] = useState('')
  const [adjusting, setAdjusting] = useState(null) // { product, newQty, movementType, reason }
  const [selectedIds, setSelectedIds] = useState([])
  const [page, setPage] = useState(1)
  const [movPage, setMovPage] = useState(1)
  const [bulkQty, setBulkQty] = useState('')
  const [bulkReason, setBulkReason] = useState('')
  const [saving, setSaving] = useState(false)

  const load = async () => {
    try {
      const [ov, mv] = await Promise.all([
        getInventoryOverview({ q, lowOnly }),
        getStockMovements({ limit: 100 }),
      ])
      setData(ov || { items: [], summary: {} })
      setMovements(mv || [])
    } catch (e) {
      showError?.(e.message || 'Failed to load inventory')
    }
  }

  useEffect(() => { load() }, [lowOnly])

  const submitAdjust = async (e) => {
    e.preventDefault()
    if (!adjusting) return
    const qty = Number(adjusting.newQty)
    if (Number.isNaN(qty) || qty < 0) return showError?.('Stock quantity must be 0 or greater')
    setSaving(true)
    try {
      await adjustInventoryStock({
        productId: adjusting.product.id,
        newQty: qty,
        movementType: adjusting.movementType,
        reason: adjusting.reason,
      })
      showSuccess?.(`Updated stock for ${adjusting.product.title}`)
      setAdjusting(null)
      load()
    } catch (err) {
      showError?.(err.message || 'Failed to adjust stock')
    } finally {
      setSaving(false)
    }
  }

  const s = data.summary || {}

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>Inventory &amp; Stock Ledger</h1>
          <p className="admin-subtitle">Monitor stock levels, low-stock alerts, manual adjustments, and complete movement history.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant={view === 'stock' ? 'primary' : 'outline'} size="sm" onClick={() => setView('stock')}>Stock Levels</Button>
          <Button variant={view === 'ledger' ? 'primary' : 'outline'} size="sm" onClick={() => setView('ledger')}>Movement Ledger ({movements.length})</Button>
        </div>
      </div>

      <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Total Products</small><div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{s.totalProducts ?? 0}</div></div>
        <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Total Units</small><div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{s.totalUnits ?? 0}</div></div>
        <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#d97706' }}>Low Stock (≤5)</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#d97706' }}>{s.lowStock ?? 0}</div></div>
        <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#dc2626' }}>Out of Stock</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#dc2626' }}>{s.outOfStock ?? 0}</div></div>
      </div>

      {adjusting && (
        <form onSubmit={submitAdjust} className="admin-card wp-menu-editor">
          <h3 style={{ margin: 0 }}>Adjust Stock: {adjusting.product.title}</h3>
          <p style={{ margin: 0, color: '#64748b' }}>Current stock: <b>{adjusting.product.stock}</b></p>
          <div className="admin-form-row">
            <div className="wp-field">
              <label>New Stock Quantity</label>
              <input type="number" min="0" className="admin-input" value={adjusting.newQty} onChange={(e) => setAdjusting({ ...adjusting, newQty: e.target.value })} required />
            </div>
            <div className="wp-field">
              <label>Movement Type</label>
              <select className="admin-input" value={adjusting.movementType} onChange={(e) => setAdjusting({ ...adjusting, movementType: e.target.value })}>
                <option value="ManualAdjustment">Manual Adjustment</option>
                <option value="Received">Stock Received</option>
                <option value="Returned">Returned Stock</option>
                <option value="Damaged">Damaged / Write-off</option>
                <option value="Opening">Opening Stock</option>
              </select>
            </div>
          </div>
          <div className="wp-field">
            <label>Reason / Reference</label>
            <input className="admin-input" placeholder="e.g. Restock shipment #104" value={adjusting.reason} onChange={(e) => setAdjusting({ ...adjusting, reason: e.target.value })} />
          </div>
          <div className="admin-form-actions">
            <Button variant="ghost" onClick={() => setAdjusting(null)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={saving}>Save Adjustment</Button>
          </div>
        </form>
      )}

      {view === 'stock' ? (
        <div className="admin-card">
          <div className="admin-card-header" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input className="admin-input" style={{ maxWidth: 240 }} placeholder="Search product…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} />
              <Button size="sm" variant="outline" onClick={load}>Search</Button>
            </div>
            <label className="wp-check">
              <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
              <span>Low / Out of stock only</span>
            </label>
          </div>
          {selectedIds.length > 0 && (
            <div style={{ padding: '10px 20px', background: '#eff6ff', borderBottom: '1px solid #bfdbfe', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <b>{selectedIds.length} selected</b>
              <input type="number" min="0" className="admin-input" style={{ width: 120 }} placeholder="New Stock" value={bulkQty} onChange={(e) => setBulkQty(e.target.value)} />
              <input className="admin-input" style={{ maxWidth: 220 }} placeholder="Reason (e.g. Restock)" value={bulkReason} onChange={(e) => setBulkReason(e.target.value)} />
              <Button
                size="sm"
                variant="primary"
                onClick={async () => {
                  const qty = Number(bulkQty)
                  if (bulkQty === '' || Number.isNaN(qty) || qty < 0) return showError?.('Stock must be 0 or greater')
                  try {
                    await bulkAdjustInventory({ items: selectedIds.map((id) => ({ productId: id, newQty: qty })), movementType: 'ManualAdjustment', reason: bulkReason })
                    showSuccess?.(`Updated stock for ${selectedIds.length} product(s)`)
                    setSelectedIds([]); setBulkQty(''); setBulkReason('')
                    load()
                  } catch (e) { showError?.(e.message || 'Bulk adjust failed') }
                }}
              >
                Apply Bulk Stock
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>Clear</Button>
            </div>
          )}
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr>
                <th style={{ width: 32 }}>
                  <input type="checkbox" checked={data.items.length > 0 && selectedIds.length === data.items.length} onChange={(e) => setSelectedIds(e.target.checked ? data.items.map((x) => x.id) : [])} aria-label="Select all inventory items" />
                </th>
                <th>Product</th><th>Category</th><th>Unit Price</th><th>Stock</th><th>Stock Value</th><th>Sold</th><th>Status</th><th>Action</th>
              </tr></thead>
              <tbody>
                {data.items.length === 0 ? (
                  <tr><td colSpan={9} className="admin-empty">No products found.</td></tr>
                ) : paginate(data.items, page, 10).rows.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <input type="checkbox" checked={selectedIds.includes(p.id)} onChange={(e) => setSelectedIds((prev) => e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id))} aria-label={`Select product ${p.id}`} />
                    </td>
                    <td>
                      <div><b>{p.title}</b></div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b' }}>ID #{p.id}{p.sku ? ` · SKU: ${p.sku}` : ''}</div>
                    </td>
                    <td>{p.categoryName || p.categorySlug}</td>
                    <td>{money(p.price)}</td>
                    <td><b>{p.stock}</b></td>
                    <td style={{ fontWeight: 600, color: '#0f172a' }}>{money((Number(p.stock) || 0) * (Number(p.price) || 0))}</td>
                    <td>{p.sold}</td>
                    <td>
                      <span className={`status-badge ${p.status === 'OutOfStock' ? 'cancelled' : p.status === 'LowStock' ? 'pending' : 'delivered'}`}>
                        {p.status === 'OutOfStock' ? 'Out of Stock' : p.status === 'LowStock' ? 'Low Stock' : 'In Stock'}
                      </span>
                    </td>
                    <td>
                      <Button size="sm" variant="outline" onClick={() => setAdjusting({ product: p, newQty: String(p.stock), movementType: 'ManualAdjustment', reason: '' })}>Adjust</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <GridPagination total={data.items.length} page={page} onPageChange={setPage} />
        </div>
      ) : (
        <div className="admin-card">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Date</th><th>Product</th><th>Type</th><th>Prev</th><th>Change</th><th>New</th><th>By</th><th>Reason</th></tr></thead>
              <tbody>
                {movements.length === 0 ? (
                  <tr><td colSpan={8} className="admin-empty">No stock movements recorded yet.</td></tr>
                ) : paginate(movements, movPage, 10).rows.map((m) => (
                  <tr key={m.id}>
                    <td>{formatDateTime(m.createdAt)}</td>
                    <td><b>{m.productTitle}</b></td>
                    <td>{m.movementType}</td>
                    <td>{m.previousQty}</td>
                    <td style={{ color: m.qtyChange >= 0 ? '#059669' : '#dc2626', fontWeight: 700 }}>{m.qtyChange >= 0 ? `+${m.qtyChange}` : m.qtyChange}</td>
                    <td><b>{m.newQty}</b></td>
                    <td>{m.performedBy}</td>
                    <td>{m.reason || (m.referenceOrderId ? `Order #${m.referenceOrderId}` : '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <GridPagination total={movements.length} page={movPage} onPageChange={setMovPage} />
        </div>
      )}
    </div>
  )
}
