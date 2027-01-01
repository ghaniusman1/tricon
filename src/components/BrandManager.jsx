import { useEffect, useState } from 'react'
import { getAdminBrands, createBrand, updateBrand, deleteBrand, restoreBrand, uploadAdminImage } from '../api/index.js'
import Button from './Button.jsx'
import GridPagination, { paginate } from './GridPagination.jsx'
import { formatDate } from '../utils/format.js'

export default function BrandManager({ showSuccess, showError }) {
  const [brands, setBrands] = useState([])
  const [showDeleted, setShowDeleted] = useState(false)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = async (includeDeleted = showDeleted) => {
    setLoading(true)
    try {
      setBrands((await getAdminBrands(includeDeleted)) || [])
    } catch (e) {
      showError?.(e.message || 'Failed to load brands')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load(showDeleted) }, [showDeleted])

  const startNew = () => setEditing({ name: '', slug: '', logoUrl: '', description: '', isActive: true })
  const startEdit = (b) => setEditing({ ...b })

  const handleSave = async (e) => {
    e.preventDefault()
    if (!editing.name.trim()) return showError?.('Brand name is required')
    setSaving(true)
    try {
      if (editing.id) {
        await updateBrand(editing.id, editing)
        showSuccess?.('Brand updated')
      } else {
        await createBrand(editing)
        showSuccess?.('Brand created')
      }
      setEditing(null)
      load()
    } catch (err) {
      showError?.(err.message || 'Failed to save brand')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (b) => {
    const count = Number(b.productCount || 0)
    if (count > 0) {
      const ok = window.confirm(
        `Brand "${b.name}" is currently assigned to ${count} product(s).\n\nClick OK to safely detach it from those products and move the brand to trash.`
      )
      if (!ok) return
      try {
        await deleteBrand(b.id, 'Detached and moved to trash', true)
        showSuccess?.(`Detached from ${count} product(s) and moved brand to trash`)
        load()
      } catch (err) {
        showError?.(err.message || 'Failed to delete brand')
      }
      return
    }
    const reason = window.prompt(`Soft-delete brand "${b.name}"? Optional reason:`)
    if (reason === null) return
    try {
      await deleteBrand(b.id, reason, false)
      showSuccess?.('Brand moved to trash')
      load()
    } catch (err) {
      showError?.(err.message || 'Failed to delete brand')
    }
  }

  const handleRestore = async (b) => {
    try {
      await restoreBrand(b.id)
      showSuccess?.('Brand restored')
      load()
    } catch (err) {
      showError?.(err.message || 'Failed to restore brand')
    }
  }

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>Brands ({brands.length})</h1>
          <p className="admin-subtitle">Manage product brands with logos, descriptions, soft delete, and restore.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <label className="wp-check">
            <input type="checkbox" checked={showDeleted} onChange={(e) => setShowDeleted(e.target.checked)} />
            <span>Show deleted</span>
          </label>
          <Button variant="primary" onClick={startNew}>+ Add Brand</Button>
        </div>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="admin-card wp-menu-editor">
          <h3 style={{ margin: 0 }}>{editing.id ? `Edit Brand: ${editing.name}` : 'Create Brand'}</h3>
          <div className="admin-form-row">
            <div className="wp-field">
              <label>Brand Name *</label>
              <input className="admin-input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Nike" required />
            </div>
            <div className="wp-field">
              <label>Slug (optional)</label>
              <input className="admin-input" value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} placeholder="auto-generated" />
            </div>
          </div>
          <div className="wp-field">
            <label>Logo (URL or Upload)</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <input className="admin-input" style={{ flex: 1, minWidth: 200 }} value={editing.logoUrl} onChange={(e) => setEditing({ ...editing, logoUrl: e.target.value })} placeholder="https://…" />
              <label className="admin-btn-sm" style={{ cursor: 'pointer', margin: 0, whiteSpace: 'nowrap' }}>
                Upload Logo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    try {
                      const res = await uploadAdminImage(file)
                      if (res?.url) {
                        setEditing((prev) => ({ ...prev, logoUrl: res.url }))
                        showSuccess?.('Brand logo uploaded')
                      }
                    } catch (err) {
                      showError?.(err.message || 'Logo upload failed')
                    }
                  }}
                />
              </label>
            </div>
            <small style={{ color: '#64748b' }}>Recommended: 400×400 px (1:1 square, PNG/WebP)</small>
            {editing.logoUrl && (
              <div style={{ marginTop: 6 }}>
                <img src={editing.logoUrl} alt="Brand logo preview" style={{ maxHeight: 36, borderRadius: 6, border: '1px solid #e2e8f0' }} />
              </div>
            )}
          </div>
          <div className="wp-field">
            <label>Description</label>
            <textarea className="admin-input" rows={2} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder="Short brand summary…" />
          </div>
          <label className="wp-check">
            <input type="checkbox" checked={Boolean(editing.isActive)} onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })} />
            <span>Active</span>
          </label>
          <div className="admin-form-actions">
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={saving}>{editing.id ? 'Update Brand' : 'Create Brand'}</Button>
          </div>
        </form>
      )}

      <div className="admin-card">
        <div className="admin-table-wrap">
          {loading ? <p style={{ padding: '1rem' }}>Loading brands…</p> : (
            <table className="admin-table">
              <thead>
                <tr><th>Logo</th><th>Name</th><th>Slug</th><th>Products</th><th>Status</th><th>Created</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {brands.length === 0 ? (
                  <tr><td colSpan={7} className="admin-empty">No brands found.</td></tr>
                ) : paginate(brands, page, 10).rows.map((b) => (
                  <tr key={b.id} style={b.isDeleted ? { opacity: 0.65 } : undefined}>
                    <td>{b.logoUrl ? <img src={b.logoUrl} alt={b.name} className="admin-table-img" /> : '—'}</td>
                    <td>
                      <b>{b.name}</b>
                      {b.description && <div style={{ fontSize: '0.76rem', color: '#64748b', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.description}</div>}
                    </td>
                    <td><code>{b.slug}</code></td>
                    <td><span style={{ background: '#f1f5f9', padding: '2px 8px', borderRadius: 99, fontSize: '0.8rem', fontWeight: 600 }}>{b.productCount ?? 0}</span></td>
                    <td>
                      {b.isDeleted ? (
                        <span className="status-badge cancelled">Deleted</span>
                      ) : b.isActive ? (
                        <span className="status-badge delivered">Active</span>
                      ) : (
                        <span className="status-badge pending">Inactive</span>
                      )}
                    </td>
                    <td style={{ fontSize: '0.82rem', color: '#64748b', whiteSpace: 'nowrap' }}>{formatDate(b.createdAt)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {b.isDeleted ? (
                          <Button size="sm" variant="success" onClick={() => handleRestore(b)}>Restore</Button>
                        ) : (
                          <>
                            <Button size="sm" variant="outline" onClick={() => startEdit(b)}>Edit</Button>
                            <Button size="sm" variant="danger" onClick={() => handleDelete(b)}>Delete</Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <GridPagination total={brands.length} page={page} onPageChange={setPage} />
      </div>
    </div>
  )
}
