import { useEffect, useState } from 'react'
import GridPagination, { paginate } from './GridPagination.jsx'
import {
  createAdminUser,
  updateAdminUser,
  deleteAdminUser,
  getAdminRoles,
  createAdminRole,
  deleteAdminRole,
  setUserRole,
  getRolePermissions,
  saveRolePermissions,
  getUserCrm,
  saveUserNotes,
} from '../api/index.js'
import Button from './Button.jsx'
import { money, formatDate } from '../utils/format.js'

const ALL_MODULES = [
  ['dashboard', 'Dashboard'],
  ['products', 'Products'],
  ['categories', 'Categories'],
  ['brands', 'Brands'],
  ['inventory', 'Inventory'],
  ['orders', 'Orders'],
  ['coupons', 'Coupons'],
  ['reviews', 'Reviews'],
  ['pages', 'Pages'],
  ['menus', 'Menus'],
  ['banners', 'Banners'],
  ['reports', 'Reports'],
  ['support', 'Support'],
]

export default function UserManager({ users = [], onReload, showSuccess, showError }) {
  const [roles, setRoles] = useState([])
  const [rolePerms, setRolePerms] = useState({})
  const [editing, setEditing] = useState(null) // null | { mode: 'create'|'edit', id?, fullName, email, password, role, isLocked }
  const [viewing, setViewing] = useState(null)
  const [crmData, setCrmData] = useState(null)
  const [crmNotes, setCrmNotes] = useState('')
  const [showRolesModal, setShowRolesModal] = useState(false)

  const openCrmView = async (u) => {
    setViewing(u)
    setCrmData(null)
    try {
      const data = await getUserCrm(u.id)
      setCrmData(data)
      setCrmNotes(data?.notes || '')
    } catch { /* fallback to basic user info */ }
  }

  const exportCustomersCsv = () => {
    const rows = [['Name', 'Email', 'Role', 'Status', 'Orders', 'TotalSpent', 'Joined'], ...filtered.map((u) => [u.fullName, u.email, (u.roles || ['Customer']).join(', '), u.isLocked ? 'Locked' : 'Active', u.orderCount ?? 0, u.totalSpent ?? 0, u.createdAt])]
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    a.download = `tricon-customers-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
  }
  const [newRoleName, setNewRoleName] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [roleFilter, setRoleFilter] = useState('all')
  const [saving, setSaving] = useState(false)

  const loadRoles = async () => {
    try {
      const [list, perms] = await Promise.all([getAdminRoles(), getRolePermissions().catch(() => ({}))])
      setRoles(Array.isArray(list) ? list : [])
      setRolePerms(perms || {})
    } catch {
      setRoles([{ id: 'admin', name: 'Admin' }, { id: 'editor', name: 'Editor' }, { id: 'customer', name: 'Customer' }])
    }
  }

  useEffect(() => { loadRoles() }, [])

  const roleNames = roles.length > 0 ? roles.map((r) => r.name) : ['Admin', 'Customer']

  const startCreate = () => setEditing({
    mode: 'create',
    fullName: '',
    email: '',
    password: '',
    role: 'Customer',
    isLocked: false,
  })

  const startEdit = (u) => setEditing({
    mode: 'edit',
    id: u.id,
    fullName: u.fullName || '',
    email: u.email || '',
    password: '',
    role: u.roles?.[0] || 'Customer',
    isLocked: Boolean(u.isLocked),
  })

  const saveUser = async (e) => {
    e.preventDefault()
    if (!editing.fullName.trim()) return showError?.('Full name is required')
    if (!editing.email.trim()) return showError?.('Email is required')
    if (editing.mode === 'create' && editing.password.length < 6) {
      return showError?.('Password must be at least 6 characters')
    }

    setSaving(true)
    try {
      if (editing.mode === 'create') {
        await createAdminUser({
          fullName: editing.fullName.trim(),
          email: editing.email.trim(),
          password: editing.password,
          role: editing.role,
        })
        showSuccess?.('User created')
      } else {
        await updateAdminUser(editing.id, {
          fullName: editing.fullName.trim(),
          email: editing.email.trim(),
          role: editing.role,
          newPassword: editing.password || null,
          isLocked: Boolean(editing.isLocked),
        })
        showSuccess?.('User updated')
      }
      setEditing(null)
      await onReload?.()
    } catch (err) {
      showError?.(err.message || 'Failed to save user')
    } finally {
      setSaving(false)
    }
  }

  const handleQuickRole = async (u, role) => {
    try {
      await setUserRole(u.id, role)
      showSuccess?.(`Role updated to ${role}`)
      await onReload?.()
    } catch (err) {
      showError?.(err.message || 'Failed to update role')
    }
  }

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete user "${u.fullName || u.email}"? This cannot be undone.`)) return
    try {
      await deleteAdminUser(u.id)
      showSuccess?.('User deleted')
      await onReload?.()
    } catch (err) {
      showError?.(err.message || 'Failed to delete user')
    }
  }

  const handleAddRole = async (e) => {
    e.preventDefault()
    if (!newRoleName.trim()) return
    try {
      await createAdminRole(newRoleName.trim())
      setNewRoleName('')
      showSuccess?.('Role created')
      loadRoles()
    } catch (err) {
      showError?.(err.message || 'Failed to create role')
    }
  }

  const handleDeleteRole = async (r) => {
    if (!window.confirm(`Delete role "${r.name}"?`)) return
    try {
      await deleteAdminRole(r.id)
      showSuccess?.('Role deleted')
      loadRoles()
    } catch (err) {
      showError?.(err.message || 'Failed to delete role')
    }
  }

  const filtered = users.filter((u) => {
    if (roleFilter !== 'all' && !(u.roles || ['Customer']).includes(roleFilter)) return false
    if (!search.trim()) return true
    const q = search.trim().toLowerCase()
    return (u.fullName || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q)
  })

  const adminCount = users.filter((u) => (u.roles || []).includes('Admin')).length
  const customerCount = users.filter((u) => !(u.roles || []).includes('Admin')).length
  const lockedCount = users.filter((u) => u.isLocked).length

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>Users &amp; Roles ({users.length})</h1>
          <p className="admin-subtitle">Create, edit, lock, or delete accounts and manage user roles.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="outline" onClick={exportCustomersCsv}>Export CSV</Button>
          <Button variant="outline" onClick={() => setShowRolesModal(!showRolesModal)}>
            🛡️ Manage Roles ({roleNames.length})
          </Button>
          <Button variant="primary" onClick={startCreate}>+ Add User</Button>
        </div>
      </div>

      <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Total Users</small><div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{users.length}</div></div>
        <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#2563eb' }}>Administrators</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#2563eb' }}>{adminCount}</div></div>
        <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#059669' }}>Customers</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#059669' }}>{customerCount}</div></div>
        <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#dc2626' }}>Locked Accounts</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#dc2626' }}>{lockedCount}</div></div>
      </div>

      {showRolesModal && (
        <div className="admin-card wp-menu-editor">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>Roles</h3>
            <Button size="sm" variant="ghost" onClick={() => setShowRolesModal(false)}>Close</Button>
          </div>
          <form onSubmit={handleAddRole} className="odv-inline">
            <input className="admin-input" placeholder="New role name (e.g. Manager, Support)" value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} />
            <Button type="submit" size="sm" variant="primary">+ Add Role</Button>
          </form>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {roles.map((r) => (
              <span key={r.id} className="odv-pills" style={{ alignItems: 'center', background: '#f8fafc', border: '1px solid #e2e8f0', padding: '4px 10px', borderRadius: 99, display: 'inline-flex', gap: 6 }}>
                <b>{r.name}</b>
                {r.name !== 'Admin' && r.name !== 'Editor' && r.name !== 'Customer' && (
                  <button type="button" onClick={() => handleDeleteRole(r)} style={{ border: 0, background: 'none', color: '#dc2626', cursor: 'pointer', fontWeight: 700 }} title="Delete role">✕</button>
                )}
              </span>
            ))}
          </div>
          <div style={{ marginTop: 14, borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
            <h4 style={{ margin: '0 0 8px' }}>Dynamic Role-Wise Permissions</h4>
            {roles.filter((r) => r.name !== 'Admin' && r.name !== 'Customer').map((r) => {
              const current = rolePerms[r.name] || []
              const toggleMod = (mod) => {
                const next = current.includes(mod) ? current.filter((x) => x !== mod) : [...current, mod]
                setRolePerms({ ...rolePerms, [r.name]: next })
              }
              return (
                <div key={r.id} style={{ marginBottom: 10, padding: 10, background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>{r.name}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    {ALL_MODULES.map(([k, lbl]) => (
                      <label key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.82rem', cursor: 'pointer' }}>
                        <input type="checkbox" checked={current.includes(k)} onChange={() => toggleMod(k)} />
                        <span>{lbl}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )
            })}
            <Button
              size="sm"
              variant="primary"
              onClick={async () => {
                try {
                  await saveRolePermissions(rolePerms)
                  showSuccess?.('Role permissions saved')
                } catch (e) { showError?.(e.message || 'Failed to save role permissions') }
              }}
            >
              Save Role Permissions
            </Button>
          </div>
        </div>
      )}

      {editing && (
        <form onSubmit={saveUser} className="admin-card wp-menu-editor">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>{editing.mode === 'create' ? 'Create New User' : `Edit User: ${editing.fullName}`}</h3>
            <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Close</Button>
          </div>
          <div className="admin-form-row">
            <div className="wp-field">
              <label>Full Name *</label>
              <input className="admin-input" value={editing.fullName} onChange={(e) => setEditing({ ...editing, fullName: e.target.value })} required />
            </div>
            <div className="wp-field">
              <label>Email *</label>
              <input className="admin-input" type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} required />
            </div>
          </div>
          <div className="admin-form-row">
            <div className="wp-field">
              <label>{editing.mode === 'create' ? 'Password *' : 'New Password (leave blank to keep)'}</label>
              <input className="admin-input" type="password" placeholder="Min 6 characters" value={editing.password} onChange={(e) => setEditing({ ...editing, password: e.target.value })} required={editing.mode === 'create'} />
            </div>
            <div className="wp-field">
              <label>Role</label>
              <select className="admin-input" value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value })}>
                {roleNames.map((rn) => <option key={rn} value={rn}>{rn}</option>)}
              </select>
            </div>
          </div>
          {editing.mode === 'edit' && (
            <label className="wp-check">
              <input type="checkbox" checked={editing.isLocked} onChange={(e) => setEditing({ ...editing, isLocked: e.target.checked })} />
              <span>Lock account (prevent sign in)</span>
            </label>
          )}
          <div className="admin-form-actions">
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editing.mode === 'create' ? 'Create User' : 'Save Changes'}
            </Button>
          </div>
        </form>
      )}

      {viewing && (
        <div className="admin-card wp-menu-editor">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>Customer CRM Profile: {viewing.fullName || viewing.email}</h3>
            <Button size="sm" variant="ghost" onClick={() => setViewing(null)}>Close</Button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
            <div className="admin-card" style={{ padding: 12 }}><small style={{ color: '#64748b' }}>Total Orders</small><div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{crmData?.totalOrders ?? viewing.orderCount ?? 0}</div></div>
            <div className="admin-card" style={{ padding: 12 }}><small style={{ color: '#059669' }}>Total Spent</small><div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#059669' }}>{money(crmData?.totalSpent ?? viewing.totalSpent ?? 0)}</div></div>
            <div className="admin-card" style={{ padding: 12 }}><small style={{ color: '#2563eb' }}>Avg Order Value</small><div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#2563eb' }}>{money(crmData?.avgOrderValue ?? 0)}</div></div>
            <div className="admin-card" style={{ padding: 12 }}><small style={{ color: '#64748b' }}>Refunded</small><div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{crmData?.refundedOrders ?? 0}</div></div>
          </div>
          <div className="admin-view-details" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, background: '#f8fafc', padding: 12, borderRadius: 8 }}>
            <div><small style={{ color: '#64748b' }}>Email</small><div><b>{viewing.email}</b></div></div>
            <div><small style={{ color: '#64748b' }}>Last Address</small><div><b>{crmData?.lastAddress || '—'}</b></div></div>
            <div><small style={{ color: '#64748b' }}>First Purchase</small><div><b>{formatDate(crmData?.firstPurchaseAt)}</b></div></div>
            <div><small style={{ color: '#64748b' }}>Last Purchase</small><div><b>{formatDate(crmData?.lastPurchaseAt)}</b></div></div>
          </div>
          <div className="wp-field">
            <label>Internal CRM Notes</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="admin-input" style={{ flex: 1 }} placeholder="VIP status, preferences, support notes…" value={crmNotes} onChange={(e) => setCrmNotes(e.target.value)} />
              <Button size="sm" variant="primary" onClick={async () => { try { await saveUserNotes(viewing.id, crmNotes); showSuccess?.('Customer notes saved') } catch (e) { showError?.(e.message || 'Failed') } }}>Save Notes</Button>
            </div>
          </div>
          {crmData?.orders?.length > 0 && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th>Order #</th><th>Date</th><th>Method</th><th>Payment</th><th>Status</th><th>Total</th></tr></thead>
                <tbody>
                  {crmData.orders.map((o) => (
                    <tr key={o.id}>
                      <td><b>#{o.id}</b></td>
                      <td>{formatDate(o.createdAt)}</td>
                      <td style={{ textTransform: 'uppercase' }}>{o.paymentMethod || 'cod'}</td>
                      <td>{o.paymentStatus}</td>
                      <td>{o.status}</td>
                      <td><b>{money(o.total)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="admin-card">
        <div className="admin-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0 }}>All Users ({filtered.length})</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="admin-input" style={{ maxWidth: 240 }} placeholder="Search name or email…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="admin-input" style={{ maxWidth: 160 }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="all">All Roles</option>
              {roleNames.map((rn) => <option key={rn} value={rn}>{rn}</option>)}
            </select>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>User</th><th>Orders &amp; Spent</th><th>Joined</th><th>Role</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="admin-empty">No users found.</td></tr>
              ) : paginate(filtered, page, 10).rows.map((u) => {
                const initials = (u.fullName || u.email || '?').trim().charAt(0).toUpperCase()
                return (
                <tr key={u.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 34, height: 34, borderRadius: '50%', background: (u.roles || []).includes('Admin') ? '#dbeafe' : '#f1f5f9', color: (u.roles || []).includes('Admin') ? '#1d4ed8' : '#334155', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.9rem', flexShrink: 0 }}>{initials}</span>
                      <div>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{u.fullName || '—'}</div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{u.orderCount ?? 0} orders</div>
                    <div style={{ fontSize: '0.78rem', color: '#059669', fontWeight: 600 }}>${Number(u.totalSpent ?? 0).toFixed(2)}</div>
                  </td>
                  <td style={{ fontSize: '0.82rem', color: '#64748b', whiteSpace: 'nowrap' }}>{formatDate(u.createdAt)}</td>
                  <td>
                    <select value={u.roles?.[0] || 'Customer'} onChange={(e) => handleQuickRole(u, e.target.value)} className="admin-role-select">
                      {roleNames.map((rn) => <option key={rn} value={rn}>{rn}</option>)}
                    </select>
                  </td>
                  <td>
                    <span className={`status-badge ${u.isLocked ? 'cancelled' : 'delivered'}`}>
                      {u.isLocked ? 'Locked' : 'Active'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="admin-btn-sm" onClick={() => openCrmView(u)}>CRM</button>
                      <button className="admin-btn-sm" onClick={() => startEdit(u)}>Edit</button>
                      <button className="admin-btn-sm del" onClick={() => handleDeleteUser(u)}>Delete</button>
                    </div>
                  </td>
                </tr>
              )})}
            </tbody>
          </table>
        </div>
        <GridPagination total={filtered.length} page={page} onPageChange={setPage} />
      </div>
    </div>
  )
}
