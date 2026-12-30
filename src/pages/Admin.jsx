import { useState, useEffect, useRef, useId } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import AdminLayout from '../components/AdminLayout.jsx'
import { ColorManager } from '../components/ColorManager.jsx'
import { SizeManager } from '../components/SizeManager.jsx'
import { TierManager } from '../components/TierManager.jsx'
import { FormField } from '../components/FormField.jsx'
import { SubmitButton } from '../components/SubmitButton.jsx'
import ImageGalleryManager from '../components/ImageGalleryManager.jsx'
import MenuManager from '../components/MenuManager.jsx'
import PageManager from '../components/PageManager.jsx'
import SettingsManager from '../components/SettingsManager.jsx'
import BrandManager from '../components/BrandManager.jsx'
import InventoryManager from '../components/InventoryManager.jsx'
import AuditLogViewer from '../components/AuditLogViewer.jsx'
import OrderDetailView from '../components/OrderDetailView.jsx'
import SupportInbox from '../components/SupportInbox.jsx'
import UserManager from '../components/UserManager.jsx'
import {
  getAdminUsers, setUserRole,
  getAdminOrders, getAdminOrder, setOrderStatus,
  getAdminProducts, createAdminProduct, updateAdminProduct, deleteAdminProduct,
  uploadProductImages,
  getAdminCategories, createAdminCategory, updateAdminCategory, deleteAdminCategory, uploadCategoryImage,
  getAdminCoupons, createAdminCoupon, updateAdminCoupon, deleteAdminCoupon,
  getAdminBanners, createAdminBanner, updateAdminBanner, deleteAdminBanner,
  getAdminReviews, deleteAdminReview,
  getMenus, createMenu, updateMenu, deleteMenu,
  getAllPagesAdmin, createPage, updatePage, deletePage,
  getSettings, updateSettings,
} from '../api/index.js'
import { useSettings } from '../context/SettingsContext.jsx'
import { money } from '../utils/format.js'

/* ───────────────────── Modal Wrapper ───────────────────── */

function Modal({ open, onClose, title, children }) {
  const prevFocus = useRef(null)
  const titleId = useId ? useId() : `modal-${Math.random().toString(36).slice(2)}`
  const closeRef = useRef(null)

  useEffect(() => {
    if (!open) return
    // Save the element that had focus so we can return to it on close.
    prevFocus.current = document.activeElement
    // Trap focus: move focus into the modal (close button).
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    // Prevent interaction with background content.
    document.body.setAttribute('aria-hidden', 'true')
    const closeBtn = closeRef.current
    if (closeBtn) closeBtn.focus()
    return () => {
      document.removeEventListener('keydown', handler)
      document.body.removeAttribute('aria-hidden')
      // Return focus to the triggering element.
      if (prevFocus.current && typeof prevFocus.current.focus === 'function') {
        prevFocus.current.focus()
      }
    }
  }, [open, onClose, titleId])

  if (!open) return null
  return (
    <>
      <div className="modal-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="modal-panel" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 id={titleId}>{title}</h3>
          <button ref={closeRef} className="modal-close" onClick={onClose} aria-label="Close dialog">✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </>
  )
}

/* ───────────────────── Confirm Delete ───────────────────── */

function ConfirmDelete({ open, onConfirm, onCancel, label = 'this item' }) {
  const prevFocus = useRef(null)
  const titleId = useId ? useId() : `confirm-delete-${Math.random().toString(36).slice(2)}`
  const closeRef = useRef(null)

  useEffect(() => {
    if (!open) return
    prevFocus.current = document.activeElement
    const handler = (e) => { if (e.key === 'Escape') onCancel() }
    document.addEventListener('keydown', handler)
    document.body.setAttribute('aria-hidden', 'true')
    const closeBtn = closeRef.current
    if (closeBtn) closeBtn.focus()
    return () => {
      document.removeEventListener('keydown', handler)
      document.body.removeAttribute('aria-hidden')
      if (prevFocus.current && typeof prevFocus.current.focus === 'function') {
        prevFocus.current.focus()
      }
    }
  }, [open, onCancel, titleId])

  if (!open) return null
  return (
    <>
      <div className="modal-backdrop" onClick={onCancel} aria-hidden="true" />
      <div className="modal-panel modal-panel-sm" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 id={titleId}>Confirm Deletion</h3>
          <button ref={closeRef} className="modal-close" onClick={onCancel} aria-label="Close dialog">✕</button>
        </div>
        <div className="modal-body confirm-del-body">
          <div className="confirm-del-icon" aria-hidden="true">⚠</div>
          <div>
            <h4>Delete {label}?</h4>
            <p>This action cannot be undone. Are you sure you want to permanently remove <b>{label}</b>?</p>
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="ui-btn ui-btn-outline ui-btn-md" onClick={onCancel}>Cancel</button>
          <button type="button" className="ui-btn ui-btn-danger ui-btn-md" onClick={onConfirm}>Delete</button>
        </div>
      </div>
    </>
  )
}

/* ───────────────────── Admin Dashboard Page ───────────────────── */

export default function AdminDashboard() {
  const { user } = useAuth()
  const { search } = useLocation()
  const nav = useNavigate()
  const { showSuccess, showError, showInfo } = useToast()
  const { invalidateCache } = useSettings()

  const sp = new URLSearchParams(search)
  const [tab, setTab] = useState(sp.get('tab') || 'dashboard')

  useEffect(() => {
    const newSp = new URLSearchParams(search)
    newSp.set('tab', tab)
    nav(`/admin?${newSp.toString()}`, { replace: true })
  }, [tab, search, nav])

  /* ───────────────────── Data State ───────────────────── */
  const [users, setUsers] = useState([])
  const [orders, setOrders] = useState([])
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [coupons, setCoupons] = useState([])
  const [banners, setBanners] = useState([])
  const [reviews, setReviews] = useState([])
  const [menus, setMenus] = useState([])
  const [pages, setPages] = useState([])
  const [settings, setSettings] = useState({})
  const [settingsLoading, setSettingsLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [prodSearch, setProdSearch] = useState('')
  const [prodCatFilter, setProdCatFilter] = useState('')
  const [prodStockFilter, setProdStockFilter] = useState('all')
  const [catSearch, setCatSearch] = useState('')
  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('all')
  const [couponSearch, setCouponSearch] = useState('')
  const [couponStatusFilter, setCouponStatusFilter] = useState('all')

  useEffect(() => { if (user?.role === 'Admin') loadAll() }, [user?.role])

  useEffect(() => {
    if (tab === 'settings') loadSettings()
  }, [tab])

  const loadAll = async () => {
    try {
        const [u, o, p, c, cp, b, r, m, pg] = await Promise.all([
          getAdminUsers(),
          getAdminOrders(),
          getAdminProducts(),
          getAdminCategories(),
          getAdminCoupons(),
          getAdminBanners(),
          getAdminReviews(),
          getMenus(),
          getAllPagesAdmin(),
        ])
      setUsers(u || [])
      setOrders(o || [])
      setProducts(p?.items || [])
      setCategories(c || [])
      setCoupons(cp || [])
      setBanners(b || [])
      setReviews(r || [])
      setMenus(m || [])
      setPages(pg || [])
    } catch (e) {
      setErr(e.message)
      showError(e.message || 'Failed to load dashboard data')
    } finally {
      setLoading(false)
    }
  }

  const loadSettings = async () => {
    setSettingsLoading(true)
    try {
      const data = await getSettings()
      setSettings(data || {})
    } catch (e) {
      showError(e.message || 'Failed to load settings')
    } finally {
      setSettingsLoading(false)
    }
  }

  /* ───────────────────── Computed Stats ───────────────────── */
  const totalRevenue = orders.reduce((s, o) => s + Number(o.total || 0), 0)
  const totalOrders = orders.length
  const pendingOrders = orders.filter((o) => o.status === 'Pending').length
  const totalUsers = users.length
  const totalProducts = products.length
  const totalCategories = categories.length
  const totalCoupons = coupons.length
  const totalBanners = banners.length
  const totalReviews = reviews.length

  const recentOrders = [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5)
  const topProducts = [...products].sort((a, b) => Number(b.sold || 0) - Number(a.sold || 0)).slice(0, 5)

  const revenueByCategory = categories.map((cat) => {
    const catProducts = products.filter((p) => p.categorySlug === cat.slug)
    const rev = catProducts.reduce((s, p) => s + Number(p.price || 0) * Number(p.sold || 0), 0)
    return { name: cat.name, value: rev }
  }).sort((a, b) => b.value - a.value).slice(0, 6)

  const maxCatRev = revenueByCategory.length > 0 ? Math.max(...revenueByCategory.map((c) => c.value)) : 1

  /* ───────────────────── Modal State ───────────────────── */
  const [openModal, setOpenModal] = useState(null) // { type, entity, id }
  const [delOpen, setDelOpen] = useState(null) // { entity, id, label }
  const [viewOrder, setViewOrder] = useState(null) // full order detail for view modal

  const openCreate = (entity) => setOpenModal({ type: 'create', entity })
  const openEdit = (entity, id) => setOpenModal({ type: 'edit', entity, id })
  const openView = async (entity, id) => {
    if (entity === 'orders') {
      try {
        const detail = await getAdminOrder(id)
        setViewOrder(detail)
      } catch (e) {
        showError(e.message || 'Failed to load order details')
        return
      }
    }
    setOpenModal({ type: 'view', entity, id })
  }
  const openDelete = (entity, id, label) => setDelOpen({ entity, id, label })
  const closeModals = () => { setOpenModal(null); setDelOpen(null); setViewOrder(null) }

  /* ───────────────────── Actions ───────────────────── */
  const setStatus = async (id, status) => {
    try {
      await setOrderStatus(id, status)
      setOrders(orders.map((o) => o.id === id ? { ...o, status } : o))
      closeModals()
      showSuccess('Order status updated')
    } catch (e) {
      showError(e.message || 'Failed to update order status')
    }
  }

  const changeRole = async (id, role) => {
    try {
      await setUserRole(id, role)
      setUsers(users.map((u) => u.id === id ? { ...u, roles: [role] } : u))
      closeModals()
      showSuccess('User role updated')
    } catch (e) {
      showError(e.message || 'Failed to update user role')
    }
  }

  const deleteItem = async (entity, id) => {
    try {
      const delFn = {
        products: deleteAdminProduct,
        categories: deleteAdminCategory,
        coupons: deleteAdminCoupon,
        banners: deleteAdminBanner,
        reviews: deleteAdminReview,
      }[entity]
      await delFn(id)
      if (entity === 'products') setProducts(products.filter((p) => p.id !== id))
      if (entity === 'categories') setCategories(categories.filter((c) => c.id !== id))
      if (entity === 'coupons') setCoupons(coupons.filter((c) => c.id !== id))
      if (entity === 'banners') setBanners(banners.filter((b) => b.id !== id))
      if (entity === 'reviews') setReviews(reviews.filter((r) => r.id !== id))
      closeModals()
      showSuccess('Record deleted successfully')
    } catch (e) {
      showError(e.message || 'Failed to delete record')
    }
  }

  const handleSettingSave = async (updates) => {
    setSettingsLoading(true)
    try {
      await updateSettings(updates)
      loadSettings()
      showSuccess('Settings saved successfully')
    } catch (e) {
      showError(e.message || 'Failed to save settings')
    } finally {
      setSettingsLoading(false)
    }
  }

  /* ───────────────────── Settings Edit State ───────────────────── */
  const [editingSetting, setEditingSetting] = useState(null) // { key, value }

  const editSetting = (key, value) => setEditingSetting({ key, value })

  const saveSettingEdit = async () => {
    if (!editingSetting) return
    setSettingsLoading(true)
    try {
      await updateSettings({ [editingSetting.key]: editingSetting.value })
      loadSettings()
      setEditingSetting(null)
      showSuccess('Setting updated')
    } catch (e) {
      showError(e.message || 'Failed to update setting')
    } finally {
      setSettingsLoading(false)
    }
  }

  if (!user) return <div className="admin-page-loading">Loading admin dashboard…</div>
  if (user?.role !== 'Admin') return (
    <div className="admin-page-loading">
      <h2>Access Denied</h2>
      <p>Admin role required.</p>
      <Link to="/" className="btn-red">Go to Home</Link>
    </div>
  )

  if (loading) return <div className="admin-page-loading">Loading admin dashboard…</div>
  if (err) return <div className="admin-page-loading"><p className="err">{err}</p></div>

  /* ───────────────────── Helpers ───────────────────── */
  const findProduct = (id) => products.find((p) => p.id === id)
  const findCategory = (id) => categories.find((c) => c.id === id)
  const findCoupon = (id) => coupons.find((c) => c.id === id)
  const findBanner = (id) => banners.find((b) => b.id === id)
  const findReview = (id) => reviews.find((r) => r.id === id)
  const findUser = (id) => users.find((u) => u.id === id)
  const findOrder = (id) => orders.find((o) => o.id === id)

  /* ───────────────────── Layout ───────────────────── */
  return (
    <AdminLayout activeTab={tab} onTabChange={setTab}>
      {/* Dashboard View */}
      {tab === 'dashboard' && (
        <>
          <div className="admin-page-header">
            <h1>Dashboard</h1>
            <p className="admin-subtitle">Store overview and key metrics</p>
          </div>

          <div className="admin-stats-grid">
            <div className="admin-stat-card primary">
              <div className="admin-stat-icon">💰</div>
              <div className="admin-stat-value">{money(totalRevenue)}</div>
              <div className="admin-stat-label">Total Revenue</div>
              <div className="admin-stat-trend positive">↑ 12% vs last month</div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-icon">🧾</div>
              <div className="admin-stat-value">{totalOrders}</div>
              <div className="admin-stat-label">Total Orders</div>
              <div className="admin-stat-trend positive">↑ 8% vs last month</div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-icon">⏳</div>
              <div className="admin-stat-value">{pendingOrders}</div>
              <div className="admin-stat-label">Pending Orders</div>
              <div className="admin-stat-trend negative">Needs attention</div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-icon">👥</div>
              <div className="admin-stat-value">{totalUsers}</div>
              <div className="admin-stat-label">Customers</div>
              <div className="admin-stat-trend positive">↑ 5% vs last month</div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-icon">📦</div>
              <div className="admin-stat-value">{totalProducts}</div>
              <div className="admin-stat-label">Products</div>
              <div className="admin-stat-trend neutral">Active listings</div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-icon">⭐</div>
              <div className="admin-stat-value">{totalReviews}</div>
              <div className="admin-stat-label">Reviews</div>
              <div className="admin-stat-trend neutral">Customer feedback</div>
            </div>
          </div>

          <div className="admin-dashboard-grid">
            <div className="admin-card">
              <div className="admin-card-header">
                <h3>Revenue by Category</h3>
              </div>
              <div className="admin-chart-container">
                {revenueByCategory.map((item) => {
                  const pct = maxCatRev > 0 ? (item.value / maxCatRev) * 100 : 0
                  return (
                    <div key={item.name} className="admin-bar-row">
                      <span className="admin-bar-label">{item.name}</span>
                      <div className="admin-bar-track">
                        <div className="admin-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="admin-bar-value">{money(item.value)}</span>
                    </div>
                  )
                })}
                {revenueByCategory.length === 0 && <p className="admin-empty">No data available</p>}
              </div>
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <h3>Recent Orders</h3>
                <button className="admin-view-all" onClick={() => setTab('orders')}>View All →</button>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr><th>Order #</th><th>Customer</th><th>Status</th><th>Total</th><th>Date</th></tr>
                  </thead>
                  <tbody>
                    {recentOrders.map((o) => (
                      <tr key={o.id}>
                        <td>#{o.id}</td>
                        <td>{o.customerName || 'Guest'}</td>
                        <td><span className={`admin-badge status-${o.status?.toLowerCase()}`}>{o.status}</span></td>
                        <td>{money(o.total)}</td>
                        <td>{new Date(o.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                    {recentOrders.length === 0 && <tr><td colSpan={5} className="admin-empty">No orders yet</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="admin-dashboard-grid">
            <div className="admin-card">
              <div className="admin-card-header">
                <h3>Top Selling Products</h3>
                <button className="admin-view-all" onClick={() => setTab('products')}>View All →</button>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr><th>Product</th><th>Category</th><th>Sold</th><th>Revenue</th><th>Stock</th></tr>
                  </thead>
                  <tbody>
                    {topProducts.map((p) => (
                      <tr key={p.id}>
                        <td>{p.title}</td>
                        <td>{p.categorySlug}</td>
                        <td>{p.sold}</td>
                        <td>{money(Number(p.price) * Number(p.sold))}</td>
                        <td>{p.stock}</td>
                      </tr>
                    ))}
                    {topProducts.length === 0 && <tr><td colSpan={5} className="admin-empty">No products yet</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="admin-card">
              <div className="admin-card-header"><h3>Quick Actions</h3></div>
              <div className="admin-quick-actions">
                <button className="admin-quick-btn primary" onClick={() => openCreate('products')}>📦 Add Product</button>
                <button className="admin-quick-btn" onClick={() => openCreate('categories')}>🗂️ Add Category</button>
                <button className="admin-quick-btn" onClick={() => setTab('orders')}>🧾 Manage Orders</button>
                <button className="admin-quick-btn" onClick={() => openCreate('coupons')}>🎟️ Create Coupon</button>
                <button className="admin-quick-btn" onClick={() => setTab('users')}>👥 Manage Users</button>
                <button className="admin-quick-btn" onClick={() => openCreate('banners')}>🖼️ Add Banner</button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ───────────────────── PRODUCTS ───────────────────── */}
      {tab === 'products' && (() => {
        const catMap = Object.fromEntries(categories.map((c) => [c.slug, c.name]))
        const inStockCount = products.filter((p) => Number(p.stock) > 5).length
        const lowStockCount = products.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= 5).length
        const outStockCount = products.filter((p) => Number(p.stock) <= 0).length
        const filteredProducts = products.filter((p) => {
          const q = prodSearch.trim().toLowerCase()
          if (q && !(p.title || '').toLowerCase().includes(q) && !(p.sku || '').toLowerCase().includes(q) && !(p.categorySlug || '').toLowerCase().includes(q)) return false
          if (prodCatFilter && p.categorySlug !== prodCatFilter && !(p.categorySlugs || []).includes(prodCatFilter)) return false
          const st = Number(p.stock) || 0
          if (prodStockFilter === 'in' && st <= 5) return false
          if (prodStockFilter === 'low' && (st <= 0 || st > 5)) return false
          if (prodStockFilter === 'out' && st > 0) return false
          return true
        })
        const vp = openModal?.entity === 'products' && openModal?.type === 'view' ? findProduct(openModal.id) : null
        return (
        <>
          <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1>Products ({products.length})</h1>
              <p className="admin-subtitle">Manage your product catalog, pricing, discounts, and stock</p>
            </div>
            <button className="btn-red" onClick={() => openCreate('products')}>+ Add Product</button>
          </div>

          <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Total Products</small><div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{products.length}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#059669' }}>In Stock (&gt;5)</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#059669' }}>{inStockCount}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#d97706' }}>Low Stock (1–5)</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#d97706' }}>{lowStockCount}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#dc2626' }}>Out of Stock</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#dc2626' }}>{outStockCount}</div></div>
          </div>

          <div className="admin-card">
            <div className="admin-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h3 style={{ margin: 0 }}>All Products ({filteredProducts.length})</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  className="admin-input"
                  style={{ maxWidth: 220 }}
                  placeholder="Search title, SKU, category…"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                />
                <select className="admin-input" style={{ maxWidth: 180 }} value={prodCatFilter} onChange={(e) => setProdCatFilter(e.target.value)}>
                  <option value="">All Categories</option>
                  {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
                <select className="admin-input" style={{ maxWidth: 150 }} value={prodStockFilter} onChange={(e) => setProdStockFilter(e.target.value)}>
                  <option value="all">All Stock</option>
                  <option value="in">In Stock</option>
                  <option value="low">Low Stock</option>
                  <option value="out">Out of Stock</option>
                </select>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Sold &amp; Rating</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => {
                    const st = Number(p.stock) || 0
                    const stockBadge = st <= 0 ? ['cancelled', 'Out of Stock'] : st <= 5 ? ['pending', `Low (${st})`] : ['delivered', `In Stock (${st})`]
                    return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <img src={p.image} alt="" className="admin-table-img" style={{ flexShrink: 0 }} />
                          <div>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>{p.title}</div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b', display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                              <span>#{p.id}</span>
                              {p.sku && <span>· SKU: {p.sku}</span>}
                              {p.freeShipping && <span style={{ color: '#059669', fontWeight: 600 }}>· Free Ship</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span style={{ background: '#f1f5f9', color: '#334155', padding: '3px 9px', borderRadius: 99, fontSize: '0.8rem', fontWeight: 500 }}>
                          {catMap[p.categorySlug] || p.categorySlug || '—'}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{money(p.price)}</div>
                        {Number(p.oldPrice) > Number(p.price) && (
                          <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                            <span style={{ textDecoration: 'line-through', marginRight: 5 }}>{money(p.oldPrice)}</span>
                            {Number(p.discount) > 0 && <span style={{ color: '#dc2626', fontWeight: 600 }}>-{p.discount}%</span>}
                          </div>
                        )}
                      </td>
                      <td><span className={`status-badge ${stockBadge[0]}`}>{stockBadge[1]}</span></td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.sold || 0} sold</div>
                        <div style={{ fontSize: '0.76rem', color: '#64748b' }}>★ {Number(p.rating || 0).toFixed(1)} ({p.reviewsCount || 0})</div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="admin-btn-sm" onClick={() => openView('products', p.id)}>View</button>
                          <button className="admin-btn-sm" onClick={() => openEdit('products', p.id)}>Edit</button>
                          <button className="admin-btn-sm del" onClick={() => openDelete('products', p.id, p.title)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  )})}
                  {filteredProducts.length === 0 && <tr><td colSpan={6} className="admin-empty">No matching products found</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          {openModal && openModal.entity === 'products' && openModal.type !== 'view' && (
            <Modal open={true} onClose={closeModals} title={openModal.type === 'create' ? 'Create Product' : 'Edit Product'}>
              <ProductForm key={`${openModal.type}-${openModal.id}`} mode={openModal.type} data={openModal.id ? findProduct(openModal.id) : null} categories={categories} onSave={handleProductSave} onCancel={closeModals} />
            </Modal>
          )}
          {vp && (
            <Modal open={true} onClose={closeModals} title="Product Details">
              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', marginBottom: 16, flexWrap: 'wrap' }}>
                <img src={vp.image} alt={vp.title} style={{ width: 88, height: 88, objectFit: 'cover', borderRadius: 10, border: '1px solid #e2e8f0' }} />
                <div style={{ flex: 1, minWidth: 200 }}>
                  <h3 style={{ margin: '0 0 4px' }}>{vp.title}</h3>
                  <div style={{ fontSize: '0.84rem', color: '#64748b' }}>ID #{vp.id} {vp.sku ? `· SKU: ${vp.sku}` : ''} · {catMap[vp.categorySlug] || vp.categorySlug}</div>
                  <div style={{ marginTop: 8, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <b style={{ fontSize: '1.15rem' }}>{money(vp.price || 0)}</b>
                    {Number(vp.oldPrice) > Number(vp.price) && <span style={{ textDecoration: 'line-through', color: '#94a3b8' }}>{money(vp.oldPrice)}</span>}
                    <span className={`status-badge ${Number(vp.stock) > 0 ? 'delivered' : 'cancelled'}`}>{vp.stock} in stock</span>
                  </div>
                </div>
              </div>
              <div className="admin-view-details" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                <div><small style={{ color: '#64748b' }}>Sold</small><div><b>{vp.sold || 0}</b></div></div>
                <div><small style={{ color: '#64748b' }}>Rating</small><div><b>★ {Number(vp.rating || 0).toFixed(1)} ({vp.reviewsCount || 0})</b></div></div>
                <div><small style={{ color: '#64748b' }}>Free Shipping</small><div><b>{vp.freeShipping ? 'Yes' : 'No'}</b></div></div>
                <div><small style={{ color: '#64748b' }}>Sizes</small><div><b>{(vp.sizes || []).join(', ') || vp.sizesJson || 'None'}</b></div></div>
              </div>
              {vp.description && <p style={{ marginTop: 12, color: '#475569', lineHeight: 1.5 }}>{vp.description}</p>}
              <div className="modal-actions">
                <button className="btn-link" onClick={closeModals}>Close</button>
              </div>
            </Modal>
          )}
        </>
        )
      })()}

      {/* ───────────────────── CATEGORIES ───────────────────── */}
      {tab === 'categories' && (() => {
        const parentCount = categories.filter((c) => !c.parentId).length
        const subCount = categories.filter((c) => Boolean(c.parentId)).length
        const discountedCount = categories.filter((c) => c.discountActive && Number(c.discountPercent) > 0).length
        const filteredCategories = categories.filter((c) => {
          const q = catSearch.trim().toLowerCase()
          if (!q) return true
          return (c.name || '').toLowerCase().includes(q) || (c.slug || '').toLowerCase().includes(q)
        })
        const vc = openModal?.entity === 'categories' && openModal?.type === 'view' ? findCategory(openModal.id) : null
        return (
        <>
          <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1>Categories ({categories.length})</h1>
              <p className="admin-subtitle">Organize parent categories, subcategories, sizes, and category-wide discounts</p>
            </div>
            <button className="btn-red" onClick={() => openCreate('categories')}>+ Add Category</button>
          </div>

          <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Total Categories</small><div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{categories.length}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#2563eb' }}>Parent Categories</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#2563eb' }}>{parentCount}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Subcategories</small><div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{subCount}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#059669' }}>Active Discounts</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#059669' }}>{discountedCount}</div></div>
          </div>

          <div className="admin-card">
            <div className="admin-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h3 style={{ margin: 0 }}>All Categories ({filteredCategories.length})</h3>
              <input className="admin-input" style={{ maxWidth: 240 }} placeholder="Search name or slug…" value={catSearch} onChange={(e) => setCatSearch(e.target.value)} />
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Category</th><th>Slug</th><th>Type</th><th>Discount</th><th>Sizes</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {filteredCategories.map((c) => {
                    let parsedSizes = []
                    try { parsedSizes = JSON.parse(c.sizesJson || '[]') } catch { parsedSizes = [] }
                    return (
                    <tr key={c.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {c.parentId ? <span style={{ color: '#64748b' }}>↳</span> : null}
                          {c.imageUrl ? (
                            <img src={c.imageUrl} alt="" style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'cover', border: '1px solid #e2e8f0', flexShrink: 0 }} />
                          ) : (
                            c.icon && <span>{c.icon}</span>
                          )}
                          <b>{c.name}</b>
                        </div>
                      </td>
                      <td><code style={{ fontSize: '0.8rem', background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>{c.slug}</code></td>
                      <td>
                        <span style={{ background: c.parentId ? '#f1f5f9' : '#eff6ff', color: c.parentId ? '#475569' : '#1d4ed8', padding: '3px 9px', borderRadius: 99, fontSize: '0.78rem', fontWeight: 600 }}>
                          {c.parentId ? 'Subcategory' : 'Parent'}
                        </span>
                      </td>
                      <td>{c.discountActive && Number(c.discountPercent) > 0 ? <span className="status-badge delivered">{c.discountPercent}% OFF</span> : <span style={{ color: '#9ca3af' }}>—</span>}</td>
                      <td>{Array.isArray(parsedSizes) && parsedSizes.length > 0 ? parsedSizes.slice(0, 4).join(', ') + (parsedSizes.length > 4 ? ` +${parsedSizes.length - 4}` : '') : <span style={{ color: '#9ca3af' }}>—</span>}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="admin-btn-sm" onClick={() => openView('categories', c.id)}>View</button>
                          <button className="admin-btn-sm" onClick={() => openEdit('categories', c.id)}>Edit</button>
                          <button className="admin-btn-sm del" onClick={() => openDelete('categories', c.id, c.name)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  )})}
                  {filteredCategories.length === 0 && <tr><td colSpan={6} className="admin-empty">No matching categories</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          {openModal && openModal.entity === 'categories' && openModal.type !== 'view' && (
            <Modal open={true} onClose={closeModals} title={openModal.type === 'create' ? 'Create Category' : 'Edit Category'}>
              <CategoryForm key={`${openModal.type}-${openModal.id}`} mode={openModal.type} data={openModal.id ? findCategory(openModal.id) : null} categories={categories} onSave={handleCategorySave} onCancel={closeModals} />
            </Modal>
          )}
          {vc && (
            <Modal open={true} onClose={closeModals} title="Category Details">
              <div className="admin-view-details" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                <div><small style={{ color: '#64748b' }}>ID</small><div><b>#{vc.id}</b></div></div>
                <div><small style={{ color: '#64748b' }}>Name</small><div><b>{vc.icon} {vc.name}</b></div></div>
                <div><small style={{ color: '#64748b' }}>Slug</small><div><b>{vc.slug}</b></div></div>
                <div><small style={{ color: '#64748b' }}>Discount</small><div><b>{vc.discountActive && Number(vc.discountPercent) > 0 ? `${vc.discountPercent}% OFF` : 'None'}</b></div></div>
                <div style={{ gridColumn: '1 / -1' }}><small style={{ color: '#64748b' }}>Sizes</small><div><b>{vc.sizesJson || '[]'}</b></div></div>
              </div>
              <div className="modal-actions">
                <button className="btn-link" onClick={closeModals}>Close</button>
              </div>
            </Modal>
          )}
        </>
        )
      })()}

      {/* ───────────────────── ORDERS ───────────────────── */}
      {tab === 'orders' && (() => {
        const pendingOrders = orders.filter((o) => o.status === 'Pending' || o.status === 'Processing').length
        const deliveredOrders = orders.filter((o) => o.status === 'Delivered').length
        const orderRevenue = orders.filter((o) => o.status !== 'Cancelled').reduce((sum, o) => sum + (Number(o.total) || 0), 0)
        const filteredOrders = orders.filter((o) => {
          const q = orderSearch.trim().toLowerCase()
          if (q && !String(o.id).includes(q) && !(o.customerName || '').toLowerCase().includes(q) && !(o.customerEmail || '').toLowerCase().includes(q)) return false
          if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false
          return true
        })
        return (
        <>
          <div className="admin-page-header">
            <h1>Orders ({orders.length})</h1>
            <p className="admin-subtitle">Track, filter, and manage customer orders and fulfillment status</p>
          </div>

          <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Total Orders</small><div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{orders.length}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#d97706' }}>Pending / Processing</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#d97706' }}>{pendingOrders}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#059669' }}>Delivered</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#059669' }}>{deliveredOrders}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#2563eb' }}>Net Revenue</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#2563eb' }}>{money(orderRevenue)}</div></div>
          </div>

          <div className="admin-card">
            <div className="admin-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h3 style={{ margin: 0 }}>All Orders ({filteredOrders.length})</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input className="admin-input" style={{ maxWidth: 230 }} placeholder="Search order #, customer, email…" value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} />
                <select className="admin-input" style={{ maxWidth: 160 }} value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)}>
                  <option value="all">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Processing">Processing</option>
                  <option value="Shipped">Shipped</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Order #</th><th>Date</th><th>Customer</th><th>Payment</th><th>Status</th><th>Total</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {filteredOrders.map((o) => (
                    <tr key={o.id}>
                      <td><b>#{o.id}</b></td>
                      <td style={{ fontSize: '0.82rem', color: '#64748b', whiteSpace: 'nowrap' }}>{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : '—'}</td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{o.customerName}</div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{o.customerEmail}</div>
                      </td>
                      <td>
                        <div style={{ textTransform: 'uppercase', fontSize: '0.78rem', fontWeight: 600 }}>{o.paymentMethod || 'cod'}</div>
                        <span className={`status-badge ${o.paymentStatus === 'Paid' ? 'delivered' : o.paymentStatus === 'Failed' ? 'cancelled' : 'pending'}`} style={{ marginTop: 2 }}>
                          {o.paymentStatus || 'Pending'}
                        </span>
                      </td>
                      <td>
                        <select value={o.status} onChange={(e) => setStatus(o.id, e.target.value)} className="admin-status-select">
                          <option value="Pending">Pending</option>
                          <option value="Processing">Processing</option>
                          <option value="Shipped">Shipped</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td><b>{money(o.total)}</b></td>
                      <td>
                        <button className="admin-btn-sm" onClick={() => openView('orders', o.id)}>View Details</button>
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && <tr><td colSpan={7} className="admin-empty">No matching orders</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          {openModal && openModal.entity === 'orders' && openModal.type === 'view' && (
            <Modal open={true} onClose={closeModals} title={`Order #${(viewOrder ? viewOrder.id : findOrder(openModal.id)?.id) ?? ''}`}>
              <OrderDetailView
                order={viewOrder || findOrder(openModal.id)}
                onClose={closeModals}
                showSuccess={showSuccess}
                showError={showError}
              />
            </Modal>
          )}
        </>
        )
      })()}

      {/* ───────────────────── USERS ───────────────────── */}
      {tab === 'users' && (
        <UserManager
          users={users}
          onReload={loadAll}
          showSuccess={showSuccess}
          showError={showError}
        />
      )}
      {/* ───────────────────── COUPONS ───────────────────── */}
      {tab === 'coupons' && (() => {
        const now = Date.now()
        const isExpired = (c) => c.expiresAt && new Date(c.expiresAt).getTime() < now
        const activeCoupons = coupons.filter((c) => c.isActive && !isExpired(c)).length
        const freeShipCoupons = coupons.filter((c) => c.freeShipping).length
        const expiredCoupons = coupons.filter((c) => isExpired(c)).length
        const filteredCoupons = coupons.filter((c) => {
          const q = couponSearch.trim().toLowerCase()
          if (q && !(c.code || '').toLowerCase().includes(q) && !(c.label || '').toLowerCase().includes(q)) return false
          if (couponStatusFilter === 'active' && (!c.isActive || isExpired(c))) return false
          if (couponStatusFilter === 'inactive' && c.isActive) return false
          if (couponStatusFilter === 'expired' && !isExpired(c)) return false
          return true
        })
        const vcp = openModal?.entity === 'coupons' && openModal?.type === 'view' ? findCoupon(openModal.id) : null
        return (
        <>
          <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1>Coupons ({coupons.length})</h1>
              <p className="admin-subtitle">Manage WooCommerce-style promo codes, usage limits, and restrictions</p>
            </div>
            <button className="btn-red" onClick={() => openCreate('coupons')}>+ Add Coupon</button>
          </div>

          <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Total Coupons</small><div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{coupons.length}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#059669' }}>Active</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#059669' }}>{activeCoupons}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#2563eb' }}>Free Shipping</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#2563eb' }}>{freeShipCoupons}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#dc2626' }}>Expired</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#dc2626' }}>{expiredCoupons}</div></div>
          </div>

          <div className="admin-card">
            <div className="admin-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h3 style={{ margin: 0 }}>All Coupons ({filteredCoupons.length})</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input className="admin-input" style={{ maxWidth: 220 }} placeholder="Search code or label…" value={couponSearch} onChange={(e) => setCouponSearch(e.target.value)} />
                <select className="admin-input" style={{ maxWidth: 150 }} value={couponStatusFilter} onChange={(e) => setCouponStatusFilter(e.target.value)}>
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="expired">Expired</option>
                </select>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Code &amp; Label</th><th>Discount</th><th>Min Spend</th><th>Usage</th><th>Expiry</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {filteredCoupons.map((c) => {
                    const exp = isExpired(c)
                    return (
                    <tr key={c.id}>
                      <td>
                        <code style={{ fontWeight: 700, background: '#f1f5f9', padding: '3px 8px', borderRadius: 6, color: '#0f172a' }}>{c.code}</code>
                        {c.label && <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 3 }}>{c.label}</div>}
                      </td>
                      <td>
                        <b>{c.isPercentage ? `${c.discountAmount}% OFF` : `${money(c.discountAmount)} OFF`}</b>
                        {c.freeShipping && <div style={{ fontSize: '0.75rem', color: '#2563eb', fontWeight: 600 }}>+ Free Shipping</div>}
                      </td>
                      <td>{Number(c.minOrderAmount) > 0 ? money(c.minOrderAmount) : <span style={{ color: '#9ca3af' }}>None</span>}</td>
                      <td>{c.usedCount || 0} / {c.usageLimit ? c.usageLimit : '∞'}</td>
                      <td style={{ fontSize: '0.82rem', color: exp ? '#dc2626' : '#64748b' }}>{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : 'Never'}</td>
                      <td>
                        <span className={`status-badge ${exp ? 'cancelled' : c.isActive ? 'delivered' : 'pending'}`}>
                          {exp ? 'Expired' : c.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="admin-btn-sm" onClick={() => openView('coupons', c.id)}>View</button>
                          <button className="admin-btn-sm" onClick={() => openEdit('coupons', c.id)}>Edit</button>
                          <button className="admin-btn-sm del" onClick={() => openDelete('coupons', c.id, c.code)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  )})}
                  {filteredCoupons.length === 0 && <tr><td colSpan={7} className="admin-empty">No matching coupons</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          {openModal && openModal.entity === 'coupons' && openModal.type !== 'view' && (
            <Modal open={true} onClose={closeModals} title={openModal.type === 'create' ? 'Create Coupon' : 'Edit Coupon'}>
              <CouponForm key={`${openModal.type}-${openModal.id}`} mode={openModal.type} data={openModal.id ? findCoupon(openModal.id) : null} categories={categories} products={products} onSave={handleCouponSave} onCancel={closeModals} />
            </Modal>
          )}
          {vcp && (
            <Modal open={true} onClose={closeModals} title="Coupon Details">
              <div className="admin-view-details" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                <div><small style={{ color: '#64748b' }}>Code</small><div><b>{vcp.code}</b></div></div>
                <div><small style={{ color: '#64748b' }}>Label</small><div><b>{vcp.label || '—'}</b></div></div>
                <div><small style={{ color: '#64748b' }}>Discount</small><div><b>{vcp.isPercentage ? `${vcp.discountAmount || 0}%` : money(vcp.discountAmount || 0)}</b></div></div>
                <div><small style={{ color: '#64748b' }}>Min Spend</small><div><b>{money(vcp.minOrderAmount || 0)}</b></div></div>
                <div><small style={{ color: '#64748b' }}>Usage</small><div><b>{vcp.usedCount || 0} / {vcp.usageLimit || 'Unlimited'}</b></div></div>
                <div><small style={{ color: '#64748b' }}>Free Shipping</small><div><b>{vcp.freeShipping ? 'Yes' : 'No'}</b></div></div>
                <div><small style={{ color: '#64748b' }}>Expires</small><div><b>{vcp.expiresAt ? new Date(vcp.expiresAt).toLocaleDateString() : 'Never'}</b></div></div>
                <div><small style={{ color: '#64748b' }}>Status</small><div><b>{vcp.isActive ? 'Active' : 'Inactive'}</b></div></div>
              </div>
              <div className="modal-actions">
                <button className="btn-link" onClick={closeModals}>Close</button>
              </div>
            </Modal>
          )}
        </>
        )
      })()}

      {/* ───────────────────── BANNERS ───────────────────── */}
      {tab === 'banners' && (
        <>
          <div className="admin-page-header">
            <h1>Banners</h1>
            <p className="admin-subtitle">Manage homepage banners</p>
            <button className="btn-red" onClick={() => openCreate('banners')}>+ Add Banner</button>
          </div>
          <div className="admin-card">
            <div className="admin-card-header"><h3>All Banners</h3></div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Title</th><th>URL</th><th>Sort</th><th>Active</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {banners.map((b) => (
                    <tr key={b.id}>
                      <td>{b.title}</td>
                      <td>{b.ctaUrl}</td>
                      <td>{b.sortOrder}</td>
                      <td>{b.isActive ? '✓' : '✗'}</td>
                      <td>
                        <button className="admin-btn-sm" onClick={() => openView('banners', b.id)}>View</button>
                        <button className="admin-btn-sm" onClick={() => openEdit('banners', b.id)}>Edit</button>
                        <button className="admin-btn-sm del" onClick={() => openDelete('banners', b.id, b.title)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                  {banners.length === 0 && <tr><td colSpan={5} className="admin-empty">No banners yet</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          {openModal && openModal.entity === 'banners' && openModal.type !== 'view' && (
            <Modal open={true} onClose={closeModals} title={openModal.type === 'create' ? 'Create Banner' : 'Edit Banner'}>
              <BannerForm key={`${openModal.type}-${openModal.id}`} mode={openModal.type} data={openModal.id ? findBanner(openModal.id) : null} onSave={handleBannerSave} onCancel={closeModals} />
            </Modal>
          )}
          {openModal && openModal.entity === 'banners' && openModal.type === 'view' && (
            <Modal open={true} onClose={closeModals} title="Banner Details">
              <div className="admin-view-details">
                <p><strong>ID:</strong> {findBanner(openModal.id)?.id}</p>
                <p><strong>Title:</strong> {findBanner(openModal.id)?.title}</p>
                <p><strong>Subtitle:</strong> {findBanner(openModal.id)?.subtitle}</p>
                <p><strong>CTA Label:</strong> {findBanner(openModal.id)?.ctaLabel}</p>
                <p><strong>CTA URL:</strong> {findBanner(openModal.id)?.ctaUrl}</p>
                <p><strong>Sort Order:</strong> {findBanner(openModal.id)?.sortOrder}</p>
                <p><strong>Active:</strong> {findBanner(openModal.id)?.isActive ? 'Yes' : 'No'}</p>
              </div>
              <div className="modal-actions">
                <button className="btn-link" onClick={closeModals}>Close</button>
              </div>
            </Modal>
          )}
        </>
      )}

      {/* ───────────────────── REVIEWS ───────────────────── */}
      {tab === 'reviews' && (
        <>
          <div className="admin-page-header">
            <h1>Reviews</h1>
            <p className="admin-subtitle">Manage product reviews</p>
          </div>
          <div className="admin-card">
            <div className="admin-card-header"><h3>All Reviews</h3></div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Product</th><th>Name</th><th>Rating</th><th>Body</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {reviews.map((r) => (
                    <tr key={r.id}>
                      <td>#{r.productId}</td>
                      <td>{r.displayName}</td>
                      <td>{'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</td>
                      <td>{r.body}</td>
                      <td>
                        <button className="admin-btn-sm" onClick={() => openView('reviews', r.id)}>View</button>
                        <button className="admin-btn-sm del" onClick={() => openDelete('reviews', r.id, r.displayName)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                  {reviews.length === 0 && <tr><td colSpan={5} className="admin-empty">No reviews yet</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          {openModal && openModal.entity === 'reviews' && openModal.type === 'view' && (
            <Modal open={true} onClose={closeModals} title="Review Details">
              <div className="admin-view-details">
                <p><strong>ID:</strong> {findReview(openModal.id)?.id}</p>
                <p><strong>Product #:</strong> {findReview(openModal.id)?.productId}</p>
                <p><strong>Name:</strong> {findReview(openModal.id)?.displayName}</p>
                <p><strong>Rating:</strong> {'★'.repeat(findReview(openModal.id)?.rating)}${'☆'.repeat(5 - (findReview(openModal.id)?.rating || 0))}</p>
                <p><strong>Body:</strong> {findReview(openModal.id)?.body}</p>
                <p><strong>Created:</strong> {findReview(openModal.id)?.createdAt}</p>
              </div>
              <div className="modal-actions">
                <button className="btn-link" onClick={closeModals}>Close</button>
              </div>
            </Modal>
          )}
        </>
      )}

      {/* ───────────────────── MENUS ───────────────────── */}
      {tab === 'menus' && (
        <MenuManager
          menus={menus}
          pages={pages}
          categories={categories}
          showSuccess={showSuccess}
          showError={showError}
          onCreate={async (payload) => {
            const created = await createMenu(payload)
            setMenus((prev) => [...prev, created])
            return created
          }}
          onUpdate={async (id, payload) => {
            const updated = await updateMenu(id, payload)
            setMenus((prev) => prev.map((m) => (m.id === id ? updated : m)))
            return updated
          }}
          onDelete={async (id) => {
            await deleteMenu(id)
            setMenus((prev) => prev.filter((m) => m.id !== id))
          }}
        />
      )}

      {/* ───────────────────── PAGES ───────────────────── */}
      {tab === 'pages' && (
        <PageManager
          pages={pages}
          showSuccess={showSuccess}
          showError={showError}
          onCreate={async (payload) => {
            const created = await createPage(payload)
            setPages((prev) => [created, ...prev])
            return created
          }}
          onUpdate={async (id, payload) => {
            const updated = await updatePage(id, payload)
            setPages((prev) => prev.map((p) => (p.id === id ? updated : p)))
            return updated
          }}
          onDelete={async (id) => {
            await deletePage(id)
            setPages((prev) => prev.filter((p) => p.id !== id))
          }}
        />
      )}
      {/* ───────────────────── BRANDS ───────────────────── */}
      {tab === 'brands' && (
        <BrandManager showSuccess={showSuccess} showError={showError} />
      )}

      {/* ───────────────────── INVENTORY & STOCK LEDGER ───────────────────── */}
      {tab === 'inventory' && (
        <InventoryManager showSuccess={showSuccess} showError={showError} />
      )}

      {/* ───────────────────── AUDIT LOGS ───────────────────── */}
      {tab === 'audit' && (
        <AuditLogViewer showError={showError} />
      )}
      {/* ───────────────────── SUPPORT & DISPUTES ───────────────────── */}
      {tab === 'support' && (
        <SupportInbox showSuccess={showSuccess} showError={showError} />
      )}

      {/* ───────────────────── SETTINGS ───────────────────── */}
      {tab === 'settings' && (
        <SettingsManager
          settings={settings}
          loading={settingsLoading}
          showSuccess={showSuccess}
          showError={showError}
          onNavigateTab={setTab}
          onSaveBulk={async (payload) => {
            await updateSettings(payload)
            await loadSettings()
            await invalidateCache?.()
          }}
        />
      )}
      {/* ───────────────────── DELETE CONFIRM ───────────────────── */}
      {delOpen && (
        <ConfirmDelete
          open={true}
          label={delOpen.label}
          onConfirm={() => deleteItem(delOpen.entity, delOpen.id)}
          onCancel={closeModals}
        />
      )}
    </AdminLayout>
  )

  /* ───────────────────── Form Save Handlers ───────────────────── */

  async function handleProductSave(mode, payload, close) {
    try {
      if (mode === 'create') {
        const { queuedFiles, ...createPayload } = payload
        const created = await createAdminProduct(createPayload)
        if (created?.id && queuedFiles?.length > 0) {
          await uploadProductImages(created.id, queuedFiles)
        }
      } else {
        const { queuedFiles, ...updatePayload } = payload
        await updateAdminProduct(updatePayload.id, updatePayload)
      }
      close()
      loadAll()
      showSuccess(mode === 'create' ? 'Product created successfully' : 'Product updated successfully')
    } catch (e) {
      throw e // re-throw so the form shows the inline error
    }
  }

  async function handleCategorySave(mode, payload, close, imageFile = null) {
    try {
      let categoryId = payload.id
      if (mode === 'create') {
        const created = await createAdminCategory(payload)
        categoryId = created?.id
      } else {
        await updateAdminCategory(payload.id, payload)
      }
      if (imageFile && categoryId) {
        await uploadCategoryImage(categoryId, imageFile)
      }
      close()
      loadAll()
      showSuccess(mode === 'create' ? 'Category created successfully' : 'Category updated successfully')
    } catch (e) {
      throw e
    }
  }

  async function handleCouponSave(mode, payload, close) {
    try {
      if (mode === 'create') await createAdminCoupon(payload)
      else await updateAdminCoupon(payload.id, payload)
      close()
      loadAll()
      showSuccess(mode === 'create' ? 'Coupon created successfully' : 'Coupon updated successfully')
    } catch (e) {
      throw e
    }
  }

  async function handleBannerSave(mode, payload, close) {
    try {
      if (mode === 'create') await createAdminBanner(payload)
      else await updateAdminBanner(payload.id, payload)
      close()
      loadAll()
      showSuccess(mode === 'create' ? 'Banner created successfully' : 'Banner updated successfully')
    } catch (e) {
      throw e
    }
  }
}

/* ───────────────────── Product Form Modal ───────────────────── */

function ProductForm({ mode, data, categories = [], onSave, onCancel }) {
  const rawImages = data?.images?.length ? data.images : (data?.image ? [data.image] : [])
  const initialImages = rawImages
    .map((img, i) => {
      const url = typeof img === 'string' ? img : (img?.url || '')
      return {
        id: (typeof img === 'object' && img?.id) ? img.id : i + 1,
        url,
        isPrimary: (typeof img === 'object' && img?.isPrimary != null) ? img.isPrimary : i === 0,
        sortOrder: (typeof img === 'object' && img?.sortOrder != null) ? img.sortOrder : i,
      }
    })
    .filter((img) => Boolean(img.url))
  const [form, setForm] = useState({
    title: data?.title || '',
    description: data?.description || '',
    price: data?.price ? String(data.price) : '',
    oldPrice: data?.oldPrice ? String(data.oldPrice) : '',
    discount: data?.discount ? String(data.discount) : '0',
    stock: data?.stock ? String(data.stock) : '0',
    freeShipping: data?.freeShipping ?? true,
    image: data?.image || '',
    videoUrl: data?.videoUrl || '',
    categorySlug: data?.categorySlug || '',
    categorySlugs: Array.isArray(data?.categorySlugs) ? data.categorySlugs : (data?.categorySlug ? [data.categorySlug] : []),
    colors: (data?.colors ?? []).map((c) => ({ name: c.name || '', hex: c.hex || '#000000' })),
    sizes: (data?.sizes ?? []).slice(),
    tiers: (data?.priceTiers ?? []).map((t) => ({ minQty: String(t.minQty), price: String(t.price) })),
  })
  const [images, setImages] = useState(initialImages)
  const [queuedFiles, setQueuedFiles] = useState([]) // [{ file, preview }] for create mode
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const ch = (e) => { const { name, value } = e.target; setForm((prev) => ({ ...prev, [name]: value })) }
  const chNum = (name) => (e) => { const { value } = e.target; setForm((prev) => ({ ...prev, [name]: value })) }
  const onColorsChange = (colorsJson) => setForm((prev) => ({ ...prev, colors: parseColors(colorsJson) }))
  const onSizesChange = (sizesJson) => setForm((prev) => ({ ...prev, sizes: parseSizes(sizesJson) }))

  const validate = () => {
    const errors = []
    if (!form.title.trim()) errors.push('Title is required')
    if (form.price === '' || Number.isNaN(Number(form.price)) || Number(form.price) <= 0) errors.push('Price must be greater than 0')
    if (form.oldPrice !== '' && (Number.isNaN(Number(form.oldPrice)) || Number(form.oldPrice) < 0)) errors.push('Old price must be 0 or greater')
    if (form.discount !== '' && (Number.isNaN(Number(form.discount)) || Number(form.discount) < 0 || Number(form.discount) > 100)) errors.push('Discount must be between 0 and 100')
    if (form.stock === '' || Number.isNaN(Number(form.stock)) || Number(form.stock) < 0) errors.push('Stock must be 0 or greater')
    if (!form.categorySlug.trim()) errors.push('Category slug is required')

    const tiersValid = form.tiers.every((t) =>
      Number.isInteger(Number(t.minQty)) && Number(t.minQty) > 0 && Number(t.price) > 0)
    if (!tiersValid) errors.push('Each price tier needs a positive quantity and price')
    const quantities = form.tiers.map((t) => Number(t.minQty))
    if (new Set(quantities).size !== quantities.length) errors.push('Price tier quantities must be unique')
    return errors
  }

  const onImagesChange = (next) => {
    setImages(next)
    const primary = next.find((i) => i.isPrimary) ?? next[0]
    setForm((prev) => ({ ...prev, image: primary?.url || prev.image || '' }))
  }

  const save = async (e) => {
    e.preventDefault()
    setErr('')
    const errors = validate()
    if (errors.length > 0) {
      setErr(errors.join('. '))
      return
    }
    setSubmitting(true)
    try {
      const primary = images.find((i) => i.isPrimary) ?? images[0]
      const img = primary?.url || (form.image || '').trim() || (data?.image || '')
      const payload = {
        id: data?.id,
        title: form.title.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        oldPrice: form.oldPrice ? Number(form.oldPrice) : 0,
        discount: Number(form.discount || 0),
        stock: Number(form.stock),
        freeShipping: form.freeShipping,
        image: img,
        videoUrl: (form.videoUrl || "").trim() || null,
        queuedFiles: queuedFiles.map((q) => q.file),
        categorySlug: form.categorySlug.trim(),
        categorySlugs: Array.from(new Set([form.categorySlug.trim(), ...(form.categorySlugs || [])].filter(Boolean))),
        ColorsJson: JSON.stringify(form.colors.map(c => ({ name: c.name, hex: c.hex }))),
        SizesJson: JSON.stringify(form.sizes),
        PriceTiersJson: JSON.stringify(
          form.tiers
            .map(t => ({ minQty: Number(t.minQty), price: Number(t.price) }))
            .sort((a, b) => a.minQty - b.minQty)
        ),
      }
      await onSave(mode, payload, onCancel)
    } catch (e) {
      setErr(e.message || 'Failed to save product. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={save} className="admin-form-grid">
      {err && <p className="err">{err}</p>}

      <div className="admin-form-section">
        <div className="admin-form-section-title">Product Information</div>
        <FormField
          label="Title" name="title" required
          value={form.title} onChange={ch}
          placeholder="e.g. Smart Watch Men Women Fitness Tracker"
          error={err && err.includes('Title') ? 'Title is required' : undefined}
        />
        {categories.length === 0 ? (
          <FormField
            label="Category Slug" name="categorySlug" required
            value={form.categorySlug} onChange={ch}
            placeholder="e.g. electronics"
          />
        ) : (
          <div className="wp-field" style={{ marginTop: 4, marginBottom: 10 }}>
            <label>Categories <span className="form-field-required">*</span></label>
            <div className="wc-cat-box">
              {categories.filter((c) => !c.parentId).map((parent) => {
                const children = categories.filter((sub) => sub.parentId === parent.id)
                const renderCheck = (cat, isChild = false) => {
                  const checked = form.categorySlugs.includes(cat.slug) || form.categorySlug === cat.slug
                  return (
                    <label key={cat.slug} className={`wc-cat-item${isChild ? " is-child" : ""}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const current = form.categorySlugs.length > 0
                            ? form.categorySlugs
                            : (form.categorySlug ? [form.categorySlug] : [])
                          const next = e.target.checked
                            ? Array.from(new Set([...current, cat.slug]))
                            : current.filter((x) => x !== cat.slug)
                          setForm((prev) => ({
                            ...prev,
                            categorySlugs: next,
                            categorySlug: next.includes(prev.categorySlug) ? prev.categorySlug : (next[0] || ""),
                          }))
                        }}
                      />
                      <span>{isChild ? "↳ " : ""}{cat.name}</span>
                      {cat.discountActive && Number(cat.discountPercent) > 0 && (
                        <em className="wc-cat-disc">-{cat.discountPercent}%</em>
                      )}
                    </label>
                  )
                }
                return [renderCheck(parent, false), ...children.map((sub) => renderCheck(sub, true))]
              })}
            </div>
          </div>
        )}
        <FormField
          label="YouTube Video URL (optional)" name="videoUrl"
          value={form.videoUrl} onChange={ch}
          placeholder="https://www.youtube.com/watch?v=..."
          helper="Optional product demo video shown on the product page"
        />
        <FormField
          label="Description" name="description"
          value={form.description} onChange={ch}
          placeholder="Describe the product features and specifications"
          error={err && err.includes('Description') ? 'Description is required' : undefined}
        />
        <div className="admin-form-row">
          <FormField
            label="Price" name="price" type="number" required
            value={form.price} onChange={chNum('price')}
            placeholder="0.00"
            error={err && err.includes('Price') ? 'Price must be greater than 0' : undefined}
          />
          <FormField
            label="Old Price" name="oldPrice" type="number"
            value={form.oldPrice} onChange={chNum('oldPrice')}
            placeholder="0.00"
            helper="Original price before discount"
          />
        </div>
        <div className="admin-form-row">
          <FormField
            label="Discount %" name="discount" type="number"
            value={form.discount} onChange={chNum('discount')}
            placeholder="0"
            helper="Discount percentage"
          />
          <FormField
            label="Stock" name="stock" type="number" required
            value={form.stock} onChange={chNum('stock')}
            placeholder="0"
            error={err && err.includes('Stock') ? 'Stock must be 0 or greater' : undefined}
          />
        </div>
      </div>

      <div className="admin-form-section">
        <div className="admin-form-section-title">Pricing Tiers</div>
        <TierManager
          value={form.tiers}
          onChange={(tiers) => setForm({ ...form, tiers })}
          label="Quantity Price Tiers"
        />
        <p className="form-hint">Optional. Each tier sets the unit price at that quantity and above. Leave empty to use the base price for all quantities.</p>
      </div>

      <div className="admin-form-section">
        <div className="admin-form-section-title">Media & Options</div>
        {data?.id ? (
          <>
            <ImageGalleryManager
              productId={data.id}
              initialImages={images}
              onChange={onImagesChange}
            />
            <p className="form-hint">Drag and drop images to upload, set a primary image, reorder, or delete gallery images. Changes are saved to the server immediately.</p>
          </>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 10 }}>
            <div className="wp-field">
              <label>Upload Product Images (Multiple)</label>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="admin-input"
                onChange={(e) => {
                  const files = Array.from(e.target.files || [])
                  if (files.length === 0) return
                  const added = files.map((file) => ({ file, preview: URL.createObjectURL(file) }))
                  setQueuedFiles((prev) => [...prev, ...added].slice(0, 10))
                  e.target.value = ""
                }}
              />
              <small style={{ color: "#64748b" }}>Select up to 10 images (JPG, PNG, WebP). The first image becomes the primary thumbnail.</small>
            </div>
            {queuedFiles.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))", gap: 8 }}>
                {queuedFiles.map((qf, idx) => (
                  <div key={idx} style={{ position: "relative", border: idx === 0 ? "2px solid #e11d48" : "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden", aspectRatio: "1/1", background: "#fff" }}>
                    <img src={qf.preview} alt="Preview" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                    {idx === 0 && <span style={{ position: "absolute", bottom: 3, left: 3, fontSize: 10, background: "#e11d48", color: "#fff", padding: "1px 5px", borderRadius: 4, fontWeight: 700 }}>Primary</span>}
                    <button
                      type="button"
                      aria-label="Remove image"
                      onClick={() => setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ position: "absolute", top: 3, right: 3, width: 20, height: "20px", borderRadius: "50%", border: 0, background: "rgba(15,23,42,0.75)", color: "#fff", cursor: "pointer", fontSize: 11, lineHeight: 1 }}
                    >✕</button>
                  </div>
                ))}
              </div>
            )}
            <FormField
              label="Or Image URL (optional fallback)" name="image"
              value={form.image} onChange={ch}
              placeholder="https://picsum.photos/seed/product/400/400"
            />
          </div>
        )}
        <label className="admin-form-check">
          <input
            type="checkbox"
            checked={form.freeShipping}
            onChange={(e) => setForm({ ...form, freeShipping: e.target.checked })}
          />
          Free shipping
        </label>
      </div>

      <div className="admin-form-section">
        <div className="admin-form-section-title">Colors</div>
        <ColorManager
          value={JSON.stringify(form.colors)}
          onChange={onColorsChange}
          label="Product Colors"
        />
        <p className="form-hint">Each color has a name and a visual picker. The backend stores them as a JSON array.</p>
      </div>

      <div className="admin-form-section">
        <div className="admin-form-section-title">Sizes</div>
        <SizeManager
          value={JSON.stringify(form.sizes)}
          onChange={onSizesChange}
          label="Product Sizes"
        />
        <p className="form-hint">Select from predefined sizes or add custom ones.</p>
      </div>

      <div className="admin-form-actions">
        <button type="button" className="btn-link" onClick={onCancel}>Cancel</button>
        <SubmitButton loading={submitting} disabled={submitting}>
          {mode === 'create' ? 'Create Product' : 'Update Product'}
        </SubmitButton>
      </div>
    </form>
  )
}

/* ───────────────────── Category Form Modal ───────────────────── */

function CategoryForm({ mode, data, categories = [], onSave, onCancel }) {
  const [form, setForm] = useState({
    name: data?.name || '',
    icon: data?.icon || '📦',
    sizes: data?.sizesJson ? parseSizes(data.sizesJson) : [],
    discountPercent: data?.discountPercent != null ? String(data.discountPercent) : '0',
    discountActive: Boolean(data?.discountActive),
    parentId: data?.parentId ? String(data.parentId) : '',
    description: data?.description || '',
    displayOrder: data?.displayOrder != null ? String(data.displayOrder) : '0',
    imageUrl: data?.imageUrl || '',
  })
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(data?.imageUrl || '')
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const ch = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const onSizesChange = (sizesJson) => setForm({ ...form, sizes: parseSizes(sizesJson) })

  const validate = () => {
    const errors = []
    if (!form.name.trim()) errors.push('Category name is required')
    const disc = Number(form.discountPercent || 0)
    if (Number.isNaN(disc) || disc < 0 || disc > 100) errors.push('Discount percent must be between 0 and 100')
    return errors
  }

  const save = async (e) => {
    e.preventDefault()
    setErr('')
    const errors = validate()
    if (errors.length > 0) {
      setErr(errors.join('. '))
      return
    }
    setSubmitting(true)
    try {
      const payload = {
        id: data?.id,
        name: form.name.trim(),
        icon: form.icon.trim() || '📦',
        sizes: form.sizes,
        discountPercent: Math.max(0, Math.min(100, Number(form.discountPercent || 0))),
        discountActive: Boolean(form.discountActive),
        parentId: form.parentId ? Number(form.parentId) : null,
        description: (form.description || "").trim(),
        displayOrder: Number(form.displayOrder || 0),
        imageUrl: form.imageUrl.trim(),
      }
      await onSave(mode, payload, onCancel, imageFile)
    } catch (e) {
      setErr(e.message || 'Failed to save category. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={save} className="admin-form-grid">
      {err && <p className="err">{err}</p>}
      <FormField
        label="Name" name="name" required
        value={form.name} onChange={ch}
        placeholder="e.g. Electronics"
        error={err && err.includes('name') ? 'Category name is required' : undefined}
      />
      <FormField
        label="Icon (emoji)" name="icon"
        value={form.icon} onChange={ch}
        placeholder="📦"
        helper="Fallback icon when no image is uploaded"
      />
      <div className="wp-field" style={{ marginBottom: 8 }}>
        <label>Category Image (Single Image)</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: 10, border: '1px dashed #cbd5e1', borderRadius: 10, background: '#f8fafc' }}>
          {imagePreview ? (
            <div style={{ position: 'relative', width: 64, height: 64, borderRadius: 8, overflow: 'hidden', border: '1px solid #cbd5e1', background: '#fff', flexShrink: 0 }}>
              <img src={imagePreview} alt="Category preview" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              <button
                type="button"
                onClick={() => { setImageFile(null); setImagePreview(''); setForm((prev) => ({ ...prev, imageUrl: '' })) }}
                title="Remove image"
                aria-label="Remove category image"
                style={{ position: 'absolute', top: 3, right: 3, width: 20, height: 20, borderRadius: '50%', border: 0, background: 'rgba(15,23,42,.8)', color: '#fff', cursor: 'pointer', fontSize: 11, fontWeight: 700, lineHeight: 1 }}
              >
                ✕
              </button>
            </div>
          ) : (
            <div style={{ width: 64, height: 64, borderRadius: 8, background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '1.4rem', flexShrink: 0 }}>
              🖼️
            </div>
          )}
          <div style={{ flex: 1, minWidth: 180 }}>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                setImageFile(file)
                setImagePreview(URL.createObjectURL(file))
                e.target.value = ''
              }}
              style={{ fontSize: '0.84rem', maxWidth: '100%' }}
            />
            <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: 4 }}>
              Upload 1 image (JPG, PNG, WebP). Replaces the emoji icon on the storefront.
            </div>
          </div>
        </div>
      </div>
      <div className="admin-form-row">
        <div className="form-field">
          <label className="form-field-label">Parent Category (for Subcategories)</label>
          <select className="form-field-input" name="parentId" value={form.parentId} onChange={ch}>
            <option value="">None (Top-level Category)</option>
            {categories.filter((c) => c.id !== data?.id && !c.parentId).map((c) => (
              <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
            ))}
          </select>
        </div>
        <FormField label="Display Order" name="displayOrder" type="number" value={form.displayOrder} onChange={ch} placeholder="0" />
      </div>
      <FormField label="Description (optional)" name="description" value={form.description} onChange={ch} placeholder="Short category description…" />
      <div className="admin-form-row">
        <FormField
          label="Category Discount (%)" name="discountPercent" type="number"
          value={form.discountPercent} onChange={ch}
          placeholder="0"
          helper="Applied automatically to all products in this category when active (0–100%)"
        />
        <label className="admin-form-check" style={{ alignSelf: "center", marginTop: 14 }}>
          <input
            type="checkbox"
            checked={form.discountActive}
            onChange={(e) => setForm({ ...form, discountActive: e.target.checked })}
          />
          Discount active
        </label>
      </div>
      <SizeManager
        value={JSON.stringify(form.sizes)}
        onChange={onSizesChange}
        label="Available Sizes"
      />
      <p className="form-hint">Select the sizes available for products in this category.</p>
      <div className="admin-form-actions">
        <button type="button" className="btn-link" onClick={onCancel}>Cancel</button>
        <SubmitButton loading={submitting} disabled={submitting}>
          {mode === 'create' ? 'Create Category' : 'Update Category'}
        </SubmitButton>
      </div>
    </form>
  )
}

/* ───────────────────── Searchable Tag Autocomplete ───────────────────── */

function TagAutocomplete({ label, placeholder, items, selectedValues, onToggle }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)

  const selectedItems = selectedValues
    .map((val) => items.find((it) => it.value === val) || { value: val, label: String(val) })
  const available = items.filter((it) => {
    if (selectedValues.includes(it.value)) return false
    const q = query.trim().toLowerCase()
    if (!q) return true
    return it.label.toLowerCase().includes(q) || (it.sub || '').toLowerCase().includes(q)
  })

  return (
    <div className="wp-field" style={{ position: 'relative', marginBottom: 10 }}>
      <label>{label}</label>
      <div
        style={{
          border: '1px solid #d1d5db',
          borderRadius: 8,
          padding: '6px 8px',
          background: '#fff',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
          alignItems: 'center',
        }}
      >
        {selectedItems.map((it) => (
          <span
            key={it.value}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#eff6ff',
              color: '#1d4ed8',
              border: '1px solid #bfdbfe',
              borderRadius: 99,
              padding: '3px 10px',
              fontSize: '0.8rem',
              fontWeight: 600,
            }}
          >
            {it.label}
            <button
              type="button"
              onClick={() => onToggle(it.value)}
              aria-label={`Remove ${it.label}`}
              style={{ border: 0, background: 'none', color: '#1d4ed8', cursor: 'pointer', fontWeight: 700, padding: 0, lineHeight: 1 }}
            >
              ✕
            </button>
          </span>
        ))}
        <input
          type="text"
          value={query}
          placeholder={selectedItems.length ? 'Add more…' : placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 160)}
          onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
          style={{
            border: 0,
            outline: 'none',
            flex: '1 1 140px',
            minWidth: 120,
            fontSize: '0.88rem',
            padding: '4px 2px',
          }}
        />
      </div>
      {open && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: '100%',
            zIndex: 30,
            marginTop: 4,
            maxHeight: 180,
            overflowY: 'auto',
            background: '#fff',
            border: '1px solid #cbd5e1',
            borderRadius: 8,
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.12)',
          }}
        >
          {available.length === 0 ? (
            <div style={{ padding: '8px 12px', fontSize: '0.82rem', color: '#64748b' }}>
              {items.length === 0 ? 'No options available' : 'No matching items'}
            </div>
          ) : (
            available.slice(0, 30).map((it) => (
              <button
                key={it.value}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault()
                  onToggle(it.value)
                  setQuery('')
                }}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  width: '100%',
                  textAlign: 'left',
                  padding: '8px 12px',
                  border: 0,
                  borderBottom: '1px solid #f1f5f9',
                  background: '#fff',
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  color: '#0f172a',
                }}
              >
                <span>{it.label}</span>
                {it.sub && <small style={{ color: '#64748b' }}>{it.sub}</small>}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

/* ───────────────────── Coupon Form Modal ───────────────────── */

function CouponForm({ mode, data, categories = [], products = [], onSave, onCancel }) {
  const parseArr = (json) => { try { const a = JSON.parse(json || '[]'); return Array.isArray(a) ? a : [] } catch { return [] } }
  const [form, setForm] = useState({
    code: data?.code || '',
    label: data?.label || '',
    discountType: data?.discountType || (data?.isPercentage === false ? 'fixed_cart' : 'percentage'),
    minOrderAmount: data?.minOrderAmount != null ? String(data.minOrderAmount) : '0',
    maxSpend: data?.maxSpend != null ? String(data.maxSpend) : '',
    discountAmount: data?.discountAmount != null ? String(data.discountAmount) : '0',
    maxDiscountAmount: data?.maxDiscountAmount != null ? String(data.maxDiscountAmount) : '',
    freeShipping: Boolean(data?.freeShipping),
    isActive: data?.isActive ?? true,
    validFrom: data?.validFrom ? new Date(data.validFrom).toISOString().slice(0, 16) : '',
    expiresAt: data?.expiresAt ? new Date(data.expiresAt).toISOString().slice(0, 16) : '',
    usageLimit: data?.usageLimit != null ? String(data.usageLimit) : '',
    usageLimitPerUser: data?.usageLimitPerUser != null ? String(data.usageLimitPerUser) : '',
    applicableCategorySlugs: parseArr(data?.applicableCategorySlugsJson),
    applicableProductIds: parseArr(data?.applicableProductIdsJson),
    excludedProductIds: parseArr(data?.excludedProductIdsJson),
  })
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const ch = (e) => { const { name, value } = e.target; setForm((prev) => ({ ...prev, [name]: value })) }
  const chNum = (name) => (e) => { const { value } = e.target; setForm((prev) => ({ ...prev, [name]: value })) }

  const toggleArr = (field, val) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(val) ? prev[field].filter((x) => x !== val) : [...prev[field], val],
    }))
  }

  const validate = () => {
    const errors = []
    if (!form.code.trim()) errors.push('Coupon code is required')
    if (!form.label.trim()) errors.push('Label is required')
    if (form.minOrderAmount === '' || Number.isNaN(Number(form.minOrderAmount)) || Number(form.minOrderAmount) < 0) errors.push('Min spend must be 0 or greater')
    if (form.discountAmount === '' || Number.isNaN(Number(form.discountAmount)) || Number(form.discountAmount) <= 0) errors.push('Discount amount must be greater than 0')
    if (form.discountType === 'percentage' && Number(form.discountAmount) > 100) errors.push('Percentage discount cannot exceed 100%')
    if (form.expiresAt && form.validFrom && new Date(form.expiresAt) <= new Date(form.validFrom)) errors.push('Expiration must be after the valid-from date')
    if (form.usageLimit && Number(form.usageLimit) < 1) errors.push('Usage limit must be at least 1')
    return errors
  }

  const save = async (e) => {
    e.preventDefault()
    setErr('')
    const errors = validate()
    if (errors.length > 0) { setErr(errors.join('. ')); return }
    setSubmitting(true)
    try {
      const payload = {
        id: data?.id,
        code: form.code.trim().toUpperCase(),
        label: form.label.trim(),
        discountType: form.discountType,
        isPercentage: form.discountType === 'percentage',
        minOrderAmount: Number(form.minOrderAmount),
        maxSpend: form.maxSpend ? Number(form.maxSpend) : null,
        discountAmount: Number(form.discountAmount),
        maxDiscountAmount: form.maxDiscountAmount ? Number(form.maxDiscountAmount) : null,
        freeShipping: Boolean(form.freeShipping),
        isActive: Boolean(form.isActive),
        validFrom: form.validFrom || null,
        expiresAt: form.expiresAt || null,
        usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
        usageLimitPerUser: form.usageLimitPerUser ? Number(form.usageLimitPerUser) : null,
        applicableCategorySlugsJson: JSON.stringify(form.applicableCategorySlugs),
        applicableProductIdsJson: JSON.stringify(form.applicableProductIds),
        excludedProductIdsJson: JSON.stringify(form.excludedProductIds),
      }
      await onSave(mode, payload, onCancel)
    } catch (e) {
      setErr(e.message || 'Failed to save coupon. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={save} className="admin-form-grid">
      {err && <p className="err">{err}</p>}
      <div className="admin-form-section">
        <div className="admin-form-section-title">General</div>
        <div className="admin-form-row">
          <FormField label="Code" name="code" required value={form.code} onChange={ch} placeholder="e.g. SAVE10" />
          <FormField label="Label" name="label" required value={form.label} onChange={ch} placeholder="e.g. 10% Off Orders" />
        </div>
        <div className="admin-form-row">
          <div className="form-field">
            <label className="form-field-label">Discount Type</label>
            <select className="form-field-input" name="discountType" value={form.discountType} onChange={ch}>
              <option value="percentage">Percentage discount (%)</option>
              <option value="fixed_cart">Fixed cart discount ($)</option>
              <option value="fixed_product">Fixed product discount ($ per item)</option>
            </select>
          </div>
          <FormField label={form.discountType === 'percentage' ? 'Discount (%)' : 'Discount Amount ($)'} name="discountAmount" type="number" required value={form.discountAmount} onChange={chNum('discountAmount')} />
        </div>
        <div className="admin-form-row">
          <FormField label="Max Discount Cap ($)" name="maxDiscountAmount" type="number" value={form.maxDiscountAmount} onChange={chNum('maxDiscountAmount')} placeholder="No cap" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 22 }}>
            <label className="admin-form-check"><input type="checkbox" checked={form.freeShipping} onChange={(e) => setForm((p) => ({ ...p, freeShipping: e.target.checked }))} /> Allow free shipping</label>
            <label className="admin-form-check"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))} /> Active</label>
          </div>
        </div>
      </div>

      <div className="admin-form-section">
        <div className="admin-form-section-title">Usage Restrictions</div>
        <div className="admin-form-row">
          <FormField label="Minimum Spend ($)" name="minOrderAmount" type="number" value={form.minOrderAmount} onChange={chNum('minOrderAmount')} placeholder="0" />
          <FormField label="Maximum Spend ($)" name="maxSpend" type="number" value={form.maxSpend} onChange={chNum('maxSpend')} placeholder="No maximum" />
        </div>
        {categories.length > 0 && (
          <TagAutocomplete
            label="Restrict to Categories (leave empty for all)"
            placeholder="Search categories…"
            items={categories.map((c) => ({ value: c.slug, label: c.name, sub: c.slug }))}
            selectedValues={form.applicableCategorySlugs}
            onToggle={(val) => toggleArr('applicableCategorySlugs', val)}
          />
        )}
        {products.length > 0 && (
          <div className="admin-form-row">
            <TagAutocomplete
              label="Include Products (optional)"
              placeholder="Search products by title, #ID, SKU…"
              items={products.map((pr) => ({ value: pr.id, label: `#${pr.id} ${pr.title}`, sub: pr.sku || pr.categorySlug }))}
              selectedValues={form.applicableProductIds}
              onToggle={(val) => toggleArr('applicableProductIds', val)}
            />
            <TagAutocomplete
              label="Exclude Products (optional)"
              placeholder="Search products to exclude…"
              items={products.map((pr) => ({ value: pr.id, label: `#${pr.id} ${pr.title}`, sub: pr.sku || pr.categorySlug }))}
              selectedValues={form.excludedProductIds}
              onToggle={(val) => toggleArr('excludedProductIds', val)}
            />
          </div>
        )}
      </div>

      <div className="admin-form-section">
        <div className="admin-form-section-title">Usage Limits &amp; Schedule</div>
        <div className="admin-form-row">
          <FormField label="Usage Limit (Total)" name="usageLimit" type="number" value={form.usageLimit} onChange={chNum('usageLimit')} placeholder="Unlimited" />
          <FormField label="Usage Limit per User" name="usageLimitPerUser" type="number" value={form.usageLimitPerUser} onChange={chNum('usageLimitPerUser')} placeholder="Unlimited" />
        </div>
        <div className="admin-form-row">
          <FormField label="Valid From" name="validFrom" type="datetime-local" value={form.validFrom} onChange={ch} />
          <FormField label="Expires At" name="expiresAt" type="datetime-local" value={form.expiresAt} onChange={ch} />
        </div>
      </div>

      <div className="admin-form-actions">
        <button type="button" className="btn-link" onClick={onCancel}>Cancel</button>
        <SubmitButton loading={submitting} disabled={submitting}>{mode === 'create' ? 'Create Coupon' : 'Update Coupon'}</SubmitButton>
      </div>
    </form>
  )
}

/* ───────────────────── Banner Form Modal ───────────────────── */

function BannerForm({ mode, data, onSave, onCancel }) {
  const [form, setForm] = useState({
    background: data?.background || '',
    title: data?.title || '',
    subtitle: data?.subtitle || '',
    ctaLabel: data?.ctaLabel || '',
    ctaUrl: data?.ctaUrl || '',
    sortOrder: data?.sortOrder ? String(data.sortOrder) : '0',
    isActive: data?.isActive ?? true,
  })
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const ch = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const chNum = (name) => (e) => setForm({ ...form, [name]: e.target.value })

  const validate = () => {
    const errors = []
    if (!form.title.trim()) errors.push('Title is required')
    if (!form.background.trim()) errors.push('Background is required')
    return errors
  }

  const save = async (e) => {
    e.preventDefault()
    setErr('')
    const errors = validate()
    if (errors.length > 0) {
      setErr(errors.join('. '))
      return
    }
    setSubmitting(true)
    try {
      const payload = {
        id: data?.id,
        background: form.background.trim(),
        title: form.title.trim(),
        subtitle: form.subtitle.trim(),
        ctaLabel: form.ctaLabel.trim(),
        ctaUrl: form.ctaUrl.trim(),
        sortOrder: Number(form.sortOrder || 0),
        isActive: form.isActive,
      }
      await onSave(mode, payload, onCancel)
    } catch (e) {
      setErr(e.message || 'Failed to save banner. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={save} className="admin-form-grid">
      {err && <p className="err">{err}</p>}
      <FormField
        label="Title" name="title" required
        value={form.title} onChange={ch}
        placeholder="e.g. Summer Sale"
        error={err && err.includes('Title') ? 'Title is required' : undefined}
      />
      <FormField
        label="Subtitle" name="subtitle"
        value={form.subtitle} onChange={ch}
        placeholder="e.g. Up to 50% off"
      />
      <FormField
        label="Background (CSS)" name="background" required
        value={form.background} onChange={ch}
        placeholder="e.g. linear-gradient(135deg, #ff4d2e, #ff7a3c)"
        error={err && err.includes('Background') ? 'Background is required' : undefined}
        helper="Any valid CSS background value"
      />
      <div className="admin-form-row">
        <FormField
          label="CTA Label" name="ctaLabel"
          value={form.ctaLabel} onChange={ch}
          placeholder="e.g. Shop Now"
        />
        <FormField
          label="CTA URL" name="ctaUrl"
          value={form.ctaUrl} onChange={ch}
          placeholder="e.g. /products"
        />
      </div>
      <FormField
        label="Sort Order" name="sortOrder" type="number"
        value={form.sortOrder} onChange={chNum('sortOrder')}
        placeholder="0"
        helper="Display order (lower = first)"
      />
      <label className="admin-form-check">
        <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
        Active
      </label>
      <div className="admin-form-actions">
        <button type="button" className="btn-link" onClick={onCancel}>Cancel</button>
        <SubmitButton loading={submitting} disabled={submitting}>
          {mode === 'create' ? 'Create Banner' : 'Update Banner'}
        </SubmitButton>
      </div>
    </form>
  )
}

/* Helper: parse colors JSON string into array of {name, hex} */
function parseColors(colorsJson) {
  if (!colorsJson) return []
  try {
    const arr = JSON.parse(colorsJson)
    if (!Array.isArray(arr)) return []
    return arr.map((c) => {
      if (typeof c === 'string') return { name: c, hex: '#000000' }
      return { name: c.name || '', hex: c.hex || '#000000' }
    })
  } catch { return [] }
}

/* Helper: parse sizes JSON string into array of strings */
function parseSizes(sizesJson) {
  if (!sizesJson) return []
  try {
    const arr = JSON.parse(sizesJson)
    return Array.isArray(arr) ? arr.filter(Boolean) : []
  } catch { return [] }
}
