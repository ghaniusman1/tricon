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
import ReportsManager from '../components/ReportsManager.jsx'
import PaymentsManager from '../components/PaymentsManager.jsx'
import FulfillmentManager from '../components/FulfillmentManager.jsx'
import EmailCenterManager from '../components/EmailCenterManager.jsx'
import ShippingZoneManager from '../components/ShippingZoneManager.jsx'
import GridPagination, { paginate } from '../components/GridPagination.jsx'
import {
  getAdminUsers, setUserRole,
  getAdminOrders, getAdminOrder, setOrderStatus, bulkUpdateOrderStatus,
  getAdminProducts, createAdminProduct, updateAdminProduct, deleteAdminProduct, bulkAssignProductBrand,
  bulkDeleteAdminProducts, bulkToggleProductFreeShipping,
  uploadProductImages,
  getAdminCategories, createAdminCategory, updateAdminCategory, deleteAdminCategory, uploadCategoryImage, bulkDeleteAdminCategories,
  getAdminBrands,
  getAdminCoupons, createAdminCoupon, updateAdminCoupon, deleteAdminCoupon, bulkCouponAction,
  getAdminBanners, createAdminBanner, updateAdminBanner, deleteAdminBanner,
  getAdminReviews, approveAdminReview, rejectAdminReview, deleteAdminReview, bulkReviewAction,
  getMenus, createMenu, updateMenu, deleteMenu,
  getAllPagesAdmin, createPage, updatePage, deletePage,
  getSettings, updateSettings, getRolePermissions,
} from '../api/index.js'
import { useSettings } from '../context/SettingsContext.jsx'
import { money, formatDate } from '../utils/format.js'

/* ───────────────────── Grid Action Icons ───────────────────── */
const ActionIcons = {
  view: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
  edit: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
  copy: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>,
  del: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>,
  check: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
  hide: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>,
}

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
  const { invalidateCache, settings: storeSettings } = useSettings()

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
  const [brands, setBrands] = useState([])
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
  const [prodBrandFilter, setProdBrandFilter] = useState('')
  const [prodStockFilter, setProdStockFilter] = useState('all')
  const [selectedProductIds, setSelectedProductIds] = useState([])
  const [bulkBrandId, setBulkBrandId] = useState('')
  const [catSearch, setCatSearch] = useState('')
  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('all')
  const [orderPayStatusFilter, setOrderPayStatusFilter] = useState('all')
  const [orderMethodFilter, setOrderMethodFilter] = useState('all')
  const [couponSearch, setCouponSearch] = useState('')
  const [couponStatusFilter, setCouponStatusFilter] = useState('all')
  const [reviewFilter, setReviewFilter] = useState('all')
  const [rolePerms, setRolePerms] = useState(null)
  const [selectedOrderIds, setSelectedOrderIds] = useState([])
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([])
  const [selectedCouponIds, setSelectedCouponIds] = useState([])
  const [selectedReviewIds, setSelectedReviewIds] = useState([])
  const [bulkStatus, setBulkStatus] = useState('Processing')
  const [gridPages, setGridPages] = useState({ products: 1, categories: 1, orders: 1, coupons: 1, banners: 1, reviews: 1 })
  const setGridPage = (key, p) => setGridPages((prev) => ({ ...prev, [key]: p }))
  const [statusModal, setStatusModal] = useState(null) // { order, status, carrier, trackingNumber }

  const canAccessAdmin = user?.role === 'Admin' || user?.role === 'Editor'
  useEffect(() => { if (canAccessAdmin) loadAll() }, [user?.role])

  useEffect(() => {
    if (tab === 'settings') loadSettings()
  }, [tab])

  const loadAll = async () => {
    try {
        const [u, o, p, c, cp, b, r, m, pg, st, br] = await Promise.all([
          getAdminUsers().catch(() => []),
          getAdminOrders().catch(() => []),
          getAdminProducts(),
          getAdminCategories(),
          getAdminCoupons().catch(() => []),
          getAdminBanners().catch(() => []),
          getAdminReviews().catch(() => []),
          getMenus().catch(() => []),
          getAllPagesAdmin().catch(() => []),
          getSettings().catch(() => ({})),
          getAdminBrands(false).catch(() => []),
        ])
      setUsers(u || [])
      setOrders(o || [])
      setProducts(p?.items || [])
      setCategories(c || [])
      setBrands(br || [])
      setCoupons(cp || [])
      setBanners(b || [])
      setReviews(r || [])
      setMenus(m || [])
      setPages(pg || [])
      if (st) {
        setSettings(st)
        try {
          const rp = JSON.parse(st['auth.role_permissions_json'] || 'null')
          if (rp) setRolePerms(rp)
        } catch { /* ignore */ }
      }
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
  const setStatus = async (id, status, carrier = null, trackingNumber = null) => {
    try {
      await setOrderStatus(id, status, carrier, trackingNumber)
      setOrders(orders.map((o) => o.id === id ? {
        ...o,
        status,
        carrier: carrier !== null && carrier !== '' ? carrier : o.carrier,
        trackingNumber: trackingNumber !== null && trackingNumber !== '' ? trackingNumber : o.trackingNumber,
      } : o))
      setStatusModal(null)
      closeModals()
      showSuccess('Order status updated')
    } catch (e) {
      showError(e.message || 'Failed to update order status')
    }
  }

  const openStatusCourierPrompt = (order, nextStatus) => {
    if (nextStatus === 'Processing' || nextStatus === 'Shipped' || nextStatus === 'Delivered') {
      setStatusModal({
        order,
        status: nextStatus,
        carrier: order.carrier || '',
        trackingNumber: order.trackingNumber || '',
      })
    } else {
      setStatus(order.id, nextStatus)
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
  if (!canAccessAdmin) return (
    <div className="admin-page-loading">
      <h2>Access Denied</h2>
      <p>Admin or Editor role required.</p>
      <Link to="/" className="btn-red">Go to Home</Link>
    </div>
  )

  const allowedTabs = user?.role === 'Admin'
    ? null
    : (rolePerms?.[user?.role] || ['dashboard', 'products', 'categories', 'brands', 'inventory', 'pages', 'menus', 'reviews', 'banners'])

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
    <AdminLayout activeTab={tab} onTabChange={setTab} allowedTabs={allowedTabs}>
      {/* Dashboard View */}
      {tab === 'dashboard' && (() => {
        // Compute 7-day daily revenue & orders from actual orders
        const days = Array.from({ length: 7 }, (_, i) => {
          const d = new Date()
          d.setDate(d.getDate() - (6 - i))
          const key = d.toISOString().slice(0, 10)
          const label = d.toLocaleDateString('en-US', { weekday: 'short' })
          const dayOrders = orders.filter((o) => o.status !== 'Cancelled' && (o.createdAt || '').slice(0, 10) === key)
          return { key, label, rev: dayOrders.reduce((s, o) => s + (Number(o.total) || 0), 0), count: dayOrders.length }
        })
        const maxDayRev = Math.max(1, ...days.map((d) => d.rev))
        const pendingRevCount = reviews.filter((r) => !r.isApproved).length
        const lowOrOutStock = products.filter((p) => Number(p.stock) <= 5).length

        // Order status breakdown for SVG donut chart
        const statusPalette = [
          ['Pending', '#f59e0b'],
          ['Processing', '#3b82f6'],
          ['Shipped', '#8b5cf6'],
          ['Delivered', '#10b981'],
          ['Cancelled', '#ef4444'],
        ]
        const statusSlices = statusPalette.map(([st, color]) => ({
          label: st,
          color,
          count: orders.filter((o) => o.status === st).length,
        }))
        const totalOrderCount = Math.max(1, orders.length)
        let cumulative = 0
        const circumference = 2 * Math.PI * 42

        return (
        <>
          <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1>Commerce Dashboard</h1>
              <p className="admin-subtitle">Real-time US store revenue, orders, inventory, and performance analytics</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="admin-btn-sm" onClick={() => setTab('reports')}>📉 Full Reports</button>
              <button className="btn-red" onClick={() => openCreate('products')}>+ New Product</button>
            </div>
          </div>

          <div className="admin-stats-grid">
            <div className="admin-stat-card primary">
              <div className="admin-stat-icon">💰</div>
              <div className="admin-stat-value">{money(totalRevenue)}</div>
              <div className="admin-stat-label">Net Revenue</div>
              <div className="admin-stat-trend neutral">{totalOrders} total orders</div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-icon">⏳</div>
              <div className="admin-stat-value">{pendingOrders}</div>
              <div className="admin-stat-label">Pending Fulfillment</div>
              <div className={`admin-stat-trend ${pendingOrders > 0 ? 'negative' : 'positive'}`}>
                {pendingOrders > 0 ? 'Needs processing' : 'All caught up'}
              </div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-icon">📦</div>
              <div className="admin-stat-value">{totalProducts}</div>
              <div className="admin-stat-label">Active Products</div>
              <div className={`admin-stat-trend ${lowOrOutStock > 0 ? 'negative' : 'positive'}`}>
                {lowOrOutStock > 0 ? `${lowOrOutStock} low/out of stock` : 'Stock healthy'}
              </div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-icon">👥</div>
              <div className="admin-stat-value">{totalUsers}</div>
              <div className="admin-stat-label">Customers &amp; Staff</div>
              <div className="admin-stat-trend neutral">Registered accounts</div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-icon">⭐</div>
              <div className="admin-stat-value">{totalReviews}</div>
              <div className="admin-stat-label">Product Reviews</div>
              <div className={`admin-stat-trend ${pendingRevCount > 0 ? 'negative' : 'positive'}`}>
                {pendingRevCount > 0 ? `${pendingRevCount} pending approval` : 'All moderated'}
              </div>
            </div>
          </div>

          {/* Interactive SVG Charts Row */}
          <div className="admin-dashboard-grid">
            <div className="admin-card">
              <div className="admin-card-header">
                <h3>7-Day Revenue Trend</h3>
                <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Last 7 days (USD)</span>
              </div>
              <div style={{ padding: '14px 20px 18px' }}>
                <svg viewBox="0 0 420 155" style={{ width: '100%', height: 170, display: 'block', overflow: 'visible' }} role="img" aria-label="7-day revenue bar chart">
                  {[0, 0.5, 1].map((t) => {
                    const y = 122 - t * 96
                    return (
                      <g key={t}>
                        <line x1="0" y1={y} x2="420" y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                        <text x="0" y={y - 4} fill="#94a3b8" fontSize="10">{money(maxDayRev * t)}</text>
                      </g>
                    )
                  })}
                  {days.map((d, i) => {
                    const barW = 34
                    const gap = 58
                    const x = 18 + i * gap
                    const h = Math.max(4, (d.rev / maxDayRev) * 96)
                    const y = 122 - h
                    return (
                      <g key={d.key}>
                        <rect x={x} y={y} width={barW} height={h} rx="6" fill={d.rev > 0 ? '#2563eb' : '#e2e8f0'} />
                        {d.rev > 0 && (
                          <text x={x + barW / 2} y={y - 5} textAnchor="middle" fill="#0f172a" fontSize="9.5" fontWeight="700">
                            ${Math.round(d.rev)}
                          </text>
                        )}
                        <text x={x + barW / 2} y="142" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="600">
                          {d.label}
                        </text>
                      </g>
                    )
                  })}
                </svg>
              </div>
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <h3>Order Status Breakdown</h3>
                <button className="admin-view-all" onClick={() => setTab('orders')}>Manage Orders →</button>
              </div>
              <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
                <svg width="124" height="124" viewBox="0 0 110 110" style={{ flexShrink: 0 }}>
                  <circle cx="55" cy="55" r="42" fill="none" stroke="#f1f5f9" strokeWidth="14" />
                  {orders.length > 0 && statusSlices.map((s) => {
                    if (s.count === 0) return null
                    const len = (s.count / totalOrderCount) * circumference
                    const offset = -cumulative
                    cumulative += len
                    return (
                      <circle
                        key={s.label}
                        cx="55"
                        cy="55"
                        r="42"
                        fill="none"
                        stroke={s.color}
                        strokeWidth="14"
                        strokeDasharray={`${len} ${circumference}`}
                        strokeDashoffset={offset}
                        transform="rotate(-90 55 55)"
                      />
                    )
                  })}
                  <text x="55" y="52" textAnchor="middle" fontSize="18" fontWeight="800" fill="#0f172a">{orders.length}</text>
                  <text x="55" y="67" textAnchor="middle" fontSize="9.5" fill="#64748b">ORDERS</text>
                </svg>
                <div style={{ display: 'grid', gap: 8, flex: 1, minWidth: 160 }}>
                  {statusSlices.map((s) => (
                    <div key={s.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.86rem' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#334155', fontWeight: 600 }}>
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: s.color }} />
                        {s.label}
                      </span>
                      <b>{s.count}</b>
                    </div>
                  ))}
                </div>
              </div>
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
                        <td><b>#{o.id}</b></td>
                        <td>{o.customerName || 'Guest'}</td>
                        <td><span className={`status-badge ${o.status?.toLowerCase()}`}>{o.status}</span></td>
                        <td><b>{money(o.total)}</b></td>
                        <td>{formatDate(o.createdAt, storeSettings)}</td>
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
                        <td><b>{p.title}</b></td>
                        <td>{p.categorySlug}</td>
                        <td>{p.sold}</td>
                        <td><b>{money(Number(p.price) * Number(p.sold))}</b></td>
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
                <button className="admin-quick-btn" onClick={() => setTab('reports')}>📉 View Reports</button>
                <button className="admin-quick-btn" onClick={() => setTab('reviews')}>⭐ Moderate Reviews</button>
                <button className="admin-quick-btn" onClick={() => openCreate('coupons')}>🎟️ Create Coupon</button>
              </div>
            </div>
          </div>
        </>
        )
      })()}

      {/* ───────────────────── PRODUCTS ───────────────────── */}
      {tab === 'products' && (() => {
        const catMap = Object.fromEntries(categories.map((c) => [c.slug, c.name]))
        const inStockCount = products.filter((p) => Number(p.stock) > 5).length
        const lowStockCount = products.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= 5).length
        const outStockCount = products.filter((p) => Number(p.stock) <= 0).length
        const filteredProducts = products.filter((p) => {
          const q = prodSearch.trim().toLowerCase()
          if (q && !(p.title || '').toLowerCase().includes(q) && !(p.sku || '').toLowerCase().includes(q) && !(p.categorySlug || '').toLowerCase().includes(q) && !(p.brandName || '').toLowerCase().includes(q)) return false
          if (prodCatFilter && p.categorySlug !== prodCatFilter && !(p.categorySlugs || []).includes(prodCatFilter)) return false
          if (prodBrandFilter === 'none' && p.brandId) return false
          if (prodBrandFilter && prodBrandFilter !== 'none' && String(p.brandId || '') !== prodBrandFilter) return false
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
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                className="admin-btn-sm"
                onClick={() => {
                  const rows = [['ID', 'Title', 'Category', 'Price', 'OldPrice', 'Discount', 'Stock', 'Sold'], ...filteredProducts.map((p) => [p.id, p.title, p.categorySlug, p.price, p.oldPrice, p.discount, p.stock, p.sold])]
                  const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
                  const a = document.createElement('a')
                  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
                  a.download = `tricon-products-${new Date().toISOString().slice(0, 10)}.csv`
                  a.click()
                }}
              >
                Export CSV
              </button>
              <button className="btn-red" onClick={() => openCreate('products')}>+ Add Product</button>
            </div>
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
                <select className="admin-input" style={{ maxWidth: 160 }} value={prodCatFilter} onChange={(e) => setProdCatFilter(e.target.value)}>
                  <option value="">All Categories</option>
                  {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
                <select className="admin-input" style={{ maxWidth: 160 }} value={prodBrandFilter} onChange={(e) => setProdBrandFilter(e.target.value)}>
                  <option value="">All Brands</option>
                  <option value="none">No Brand</option>
                  {brands.map((b) => <option key={b.id} value={String(b.id)}>{b.name}{!b.isActive ? ' (Inactive)' : ''}</option>)}
                </select>
                <select className="admin-input" style={{ maxWidth: 150 }} value={prodStockFilter} onChange={(e) => setProdStockFilter(e.target.value)}>
                  <option value="all">All Stock</option>
                  <option value="in">In Stock</option>
                  <option value="low">Low Stock</option>
                  <option value="out">Out of Stock</option>
                </select>
              </div>
            </div>
            {selectedProductIds.length > 0 && (
              <div style={{ padding: '10px 20px', background: '#eff6ff', borderBottom: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <b>{selectedProductIds.length} selected</b>
                <select className="admin-input" style={{ maxWidth: 200 }} value={bulkBrandId} onChange={(e) => setBulkBrandId(e.target.value)}>
                  <option value="">Remove Brand (None)</option>
                  {brands.filter((b) => b.isActive && !b.isDeleted).map((b) => (
                    <option key={b.id} value={String(b.id)}>{b.name}</option>
                  ))}
                </select>
                <button
                  className="admin-btn-sm"
                  onClick={async () => {
                    try {
                      const res = await bulkAssignProductBrand(selectedProductIds, bulkBrandId ? Number(bulkBrandId) : null)
                      showSuccess(`Updated brand for ${res?.updated ?? selectedProductIds.length} product(s)`)
                      setSelectedProductIds([])
                      loadAll()
                    } catch (e) { showError(e.message || 'Bulk brand update failed') }
                  }}
                >
                  Assign Brand
                </button>
                <button
                  className="admin-btn-sm"
                  onClick={async () => {
                    try {
                      const res = await bulkToggleProductFreeShipping(selectedProductIds, true)
                      showSuccess(`Enabled free shipping for ${res?.updated ?? selectedProductIds.length} product(s)`)
                      setSelectedProductIds([])
                      loadAll()
                    } catch (e) { showError(e.message || 'Bulk update failed') }
                  }}
                >
                  Set Free Ship
                </button>
                <button
                  className="admin-btn-sm"
                  onClick={async () => {
                    try {
                      const res = await bulkToggleProductFreeShipping(selectedProductIds, false)
                      showSuccess(`Set paid shipping for ${res?.updated ?? selectedProductIds.length} product(s)`)
                      setSelectedProductIds([])
                      loadAll()
                    } catch (e) { showError(e.message || 'Bulk update failed') }
                  }}
                >
                  Set Paid Ship
                </button>
                <button
                  className="admin-btn-sm del"
                  onClick={async () => {
                    if (!window.confirm(`Delete ${selectedProductIds.length} selected product(s)? Products referenced in orders will be skipped.`)) return
                    try {
                      const res = await bulkDeleteAdminProducts(selectedProductIds)
                      showSuccess(`Deleted ${res?.deleted ?? 0} product(s)` + (res?.skipped ? ` (${res.skipped} skipped — referenced by orders)` : ''))
                      setSelectedProductIds([])
                      loadAll()
                    } catch (e) { showError(e.message || 'Bulk delete failed') }
                  }}
                >
                  Delete Selected
                </button>
                <button className="btn-link" onClick={() => setSelectedProductIds([])}>Clear</button>
              </div>
            )}
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 32 }}>
                      <input
                        type="checkbox"
                        checked={filteredProducts.length > 0 && selectedProductIds.length === filteredProducts.length}
                        onChange={(e) => setSelectedProductIds(e.target.checked ? filteredProducts.map((p) => p.id) : [])}
                        aria-label="Select all products"
                      />
                    </th>
                    <th>Product</th><th>Brand</th><th>Category</th><th>Price</th><th>Stock</th><th>Sold &amp; Rating</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginate(filteredProducts, gridPages.products, 10).rows.map((p) => {
                    const st = Number(p.stock) || 0
                    const lowThresh = Math.max(1, Number(storeSettings?.['inventory.low_stock_threshold'] || 5))
                    const stockBadge = st <= 0 ? ['cancelled', 'Out of Stock'] : st <= lowThresh ? ['pending', `Low (${st})`] : ['delivered', `In Stock (${st})`]
                    return (
                    <tr key={p.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedProductIds.includes(p.id)}
                          onChange={(e) => setSelectedProductIds((prev) => e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id))}
                          aria-label={`Select product ${p.id}`}
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <img src={p.image} alt="" className="admin-table-img" style={{ flexShrink: 0 }} />
                          <div>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>{p.title}</div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b', display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                              <span>#{p.id}</span>
                              {p.sku && <span>· SKU: {p.sku}</span>}
                              {p.freeShipping && <span style={{ color: '#059669', fontWeight: 600 }}>· Free Ship</span>}
                              {p.isHot && <span style={{ color: '#dc2626', fontWeight: 700 }}>· 🔥 Hot</span>}
                              {p.isFeatured && <span style={{ color: '#7c3aed', fontWeight: 700 }}>· ⭐ Featured</span>}
                              {p.isNew && <span style={{ color: '#0284c7', fontWeight: 700 }}>· ✨ New</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        {p.brandName ? (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#f8fafc', border: '1px solid #e2e8f0', padding: '3px 8px', borderRadius: 99, fontSize: '0.8rem' }}>
                            {p.brandLogoUrl && <img src={p.brandLogoUrl} alt="" style={{ width: 16, height: 16, borderRadius: '50%', objectFit: 'cover' }} />}
                            <b>{p.brandName}</b>
                            {p.brandIsActive === false && <span style={{ color: '#d97706', fontSize: '0.72rem' }}>(Inactive)</span>}
                          </div>
                        ) : <span style={{ color: '#94a3b8' }}>—</span>}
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
                        <div className="admin-actions-row">
                          <button type="button" className="admin-icon-btn" data-tooltip="View" title="View" aria-label="View" onClick={() => openView('products', p.id)}>{ActionIcons.view}</button>
                          <button type="button" className="admin-icon-btn" data-tooltip="Edit" title="Edit" aria-label="Edit" onClick={() => openEdit('products', p.id)}>{ActionIcons.edit}</button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            data-tooltip="Duplicate"
                            title="Duplicate"
                            aria-label="Duplicate"
                            onClick={async () => {
                              try {
                                await createAdminProduct({
                                  title: `${p.title} (Copy)`,
                                  description: p.description || '',
                                  price: Number(p.price),
                                  oldPrice: Number(p.oldPrice || 0),
                                  discount: Number(p.discount || 0),
                                  stock: Number(p.stock || 0),
                                  freeShipping: Boolean(p.freeShipping),
                                  image: p.image || '',
                                  videoUrl: p.videoUrl || null,
                                  categorySlug: p.categorySlug,
                                  categorySlugs: p.categorySlugs || [p.categorySlug],
                                  ColorsJson: JSON.stringify(p.colors || []),
                                  SizesJson: JSON.stringify(p.sizes || []),
                                  PriceTiersJson: JSON.stringify(p.priceTiers || []),
                                  VariantPricesJson: JSON.stringify(p.variantPrices || []),
                                })
                                showSuccess('Product duplicated')
                                loadAll()
                              } catch (e) { showError(e.message || 'Failed to duplicate') }
                            }}
                          >
                            {ActionIcons.copy}
                          </button>
                          <button type="button" className="admin-icon-btn del" data-tooltip="Delete" title="Delete" aria-label="Delete" onClick={() => openDelete('products', p.id, p.title)}>{ActionIcons.del}</button>
                        </div>
                      </td>
                    </tr>
                  )})}
                  {filteredProducts.length === 0 && <tr><td colSpan={8} className="admin-empty">No matching products found</td></tr>}
                </tbody>
              </table>
            </div>
            <GridPagination total={filteredProducts.length} page={gridPages.products} onPageChange={(p) => setGridPage('products', p)} />
          </div>

          {openModal && openModal.entity === 'products' && openModal.type !== 'view' && (
            <Modal open={true} onClose={closeModals} title={openModal.type === 'create' ? 'Create Product' : 'Edit Product'}>
              <ProductForm key={`${openModal.type}-${openModal.id}`} mode={openModal.type} data={openModal.id ? findProduct(openModal.id) : null} categories={categories} brands={brands} onSave={handleProductSave} onCancel={closeModals} />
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
            {selectedCategoryIds.length > 0 && (
              <div style={{ padding: '10px 20px', background: '#eff6ff', borderBottom: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <b>{selectedCategoryIds.length} selected</b>
                <button
                  className="admin-btn-sm del"
                  onClick={async () => {
                    if (!window.confirm(`Delete ${selectedCategoryIds.length} selected categories? Categories with products or subcategories will be skipped.`)) return
                    try {
                      const res = await bulkDeleteAdminCategories(selectedCategoryIds)
                      showSuccess(`Deleted ${res?.deleted ?? 0} categories` + (res?.skipped ? ` (${res.skipped} skipped)` : ''))
                      setSelectedCategoryIds([])
                      loadAll()
                    } catch (e) { showError(e.message || 'Bulk delete failed') }
                  }}
                >
                  Delete Selected
                </button>
                <button className="btn-link" onClick={() => setSelectedCategoryIds([])}>Clear</button>
              </div>
            )}
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 32 }}>
                      <input
                        type="checkbox"
                        checked={filteredCategories.length > 0 && selectedCategoryIds.length === filteredCategories.length}
                        onChange={(e) => setSelectedCategoryIds(e.target.checked ? filteredCategories.map((c) => c.id) : [])}
                        aria-label="Select all categories"
                      />
                    </th>
                    <th>Category</th><th>Slug</th><th>Type</th><th>Products</th><th>Discount</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginate(filteredCategories, gridPages.categories, 10).rows.map((c) => {
                    const prodCount = products.filter((p) => p.categorySlug === c.slug || (Array.isArray(p.categorySlugs) && p.categorySlugs.includes(c.slug))).length
                    return (
                    <tr key={c.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedCategoryIds.includes(c.id)}
                          onChange={(e) => setSelectedCategoryIds((prev) => e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id))}
                          aria-label={`Select category ${c.id}`}
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {c.parentId ? <span style={{ color: '#64748b' }}>↳</span> : null}
                          {c.imageUrl ? (
                            <img src={c.imageUrl} alt={c.name} style={{ width: 34, height: 34, borderRadius: 8, objectFit: 'cover', border: '1px solid #e2e8f0', flexShrink: 0 }} />
                          ) : (
                            <span style={{ width: 34, height: 34, borderRadius: 8, background: '#f1f5f9', border: '1px solid #e2e8f0', color: '#94a3b8', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.78rem', fontWeight: 700, flexShrink: 0 }}>
                              {(c.name || '?')[0]?.toUpperCase()}
                            </span>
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
                      <td>
                        <span className="status-badge processing" style={{ fontWeight: 600 }}>
                          {prodCount}
                        </span>
                      </td>
                      <td>{c.discountActive && Number(c.discountPercent) > 0 ? <span className="status-badge delivered">{c.discountPercent}% OFF</span> : <span style={{ color: '#9ca3af' }}>—</span>}</td>
                      <td>
                        <div className="admin-actions-row">
                          <button type="button" className="admin-icon-btn" data-tooltip="View" title="View" aria-label="View" onClick={() => openView('categories', c.id)}>{ActionIcons.view}</button>
                          <button type="button" className="admin-icon-btn" data-tooltip="Edit" title="Edit" aria-label="Edit" onClick={() => openEdit('categories', c.id)}>{ActionIcons.edit}</button>
                          <button type="button" className="admin-icon-btn del" data-tooltip="Delete" title="Delete" aria-label="Delete" onClick={() => openDelete('categories', c.id, c.name)}>{ActionIcons.del}</button>
                        </div>
                      </td>
                    </tr>
                  )})}
                  {filteredCategories.length === 0 && <tr><td colSpan={7} className="admin-empty">No matching categories</td></tr>}
                </tbody>
              </table>
            </div>
            <GridPagination total={filteredCategories.length} page={gridPages.categories} onPageChange={(p) => setGridPage('categories', p)} />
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
          if (orderPayStatusFilter !== 'all' && (o.paymentStatus || 'Pending').toLowerCase() !== orderPayStatusFilter) return false
          if (orderMethodFilter !== 'all' && (o.paymentMethod || 'cod').toLowerCase() !== orderMethodFilter) return false
          return true
        })
        return (
        <>
          <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1>Orders ({orders.length})</h1>
              <p className="admin-subtitle">Track, filter, bulk-update, and manage customer orders</p>
            </div>
            <button
              className="admin-btn-sm"
              onClick={() => {
                const rows = [['Order#', 'Date', 'Customer', 'Email', 'Method', 'PaymentStatus', 'Status', 'Total'], ...filteredOrders.map((o) => [o.id, o.createdAt, o.customerName, o.customerEmail, o.paymentMethod, o.paymentStatus, o.status, o.total])]
                const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
                const a = document.createElement('a')
                a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
                a.download = `tricon-orders-${new Date().toISOString().slice(0, 10)}.csv`
                a.click()
              }}
            >
              Export Orders CSV
            </button>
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
                <select className="admin-input" style={{ maxWidth: 150 }} value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)}>
                  <option value="all">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Processing">Processing</option>
                  <option value="Shipped">Shipped</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
                <select className="admin-input" style={{ maxWidth: 150 }} value={orderPayStatusFilter} onChange={(e) => setOrderPayStatusFilter(e.target.value)}>
                  <option value="all">All Payments</option>
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                  <option value="refunded">Refunded</option>
                  <option value="failed">Failed</option>
                </select>
                <select className="admin-input" style={{ maxWidth: 130 }} value={orderMethodFilter} onChange={(e) => setOrderMethodFilter(e.target.value)}>
                  <option value="all">All Methods</option>
                  <option value="stripe">Stripe</option>
                  <option value="cod">COD</option>
                </select>
              </div>
            </div>
            {selectedOrderIds.length > 0 && (
              <div style={{ padding: '10px 20px', background: '#eff6ff', borderBottom: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <b>{selectedOrderIds.length} selected</b>
                <select className="admin-input" style={{ maxWidth: 160 }} value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)}>
                  <option value="Pending">Pending</option>
                  <option value="Processing">Processing</option>
                  <option value="Shipped">Shipped</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
                <button
                  className="admin-btn-sm"
                  onClick={async () => {
                    try {
                      const res = await bulkUpdateOrderStatus(selectedOrderIds, bulkStatus)
                      showSuccess(`Updated ${res?.updated ?? selectedOrderIds.length} orders to ${bulkStatus}`)
                      setSelectedOrderIds([])
                      loadAll()
                    } catch (e) { showError(e.message || 'Bulk update failed') }
                  }}
                >
                  Apply Bulk Status
                </button>
                <button className="btn-link" onClick={() => setSelectedOrderIds([])}>Clear</button>
              </div>
            )}
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 32 }}>
                      <input
                        type="checkbox"
                        checked={filteredOrders.length > 0 && selectedOrderIds.length === filteredOrders.length}
                        onChange={(e) => setSelectedOrderIds(e.target.checked ? filteredOrders.map((o) => o.id) : [])}
                        aria-label="Select all orders"
                      />
                    </th>
                    <th>Order #</th><th>Date</th><th>Customer</th><th>Shipping &amp; Items</th><th>Payment</th><th>Status</th><th>Total</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginate(filteredOrders, gridPages.orders, 10).rows.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedOrderIds.includes(o.id)}
                          onChange={(e) => setSelectedOrderIds((prev) => e.target.checked ? [...prev, o.id] : prev.filter((x) => x !== o.id))}
                          aria-label={`Select order ${o.id}`}
                        />
                      </td>
                      <td>
                        <button type="button" className="btn-link" style={{ fontWeight: 700, padding: 0 }} onClick={() => openView('orders', o.id)}>
                          #{o.id}
                        </button>
                      </td>
                      <td style={{ fontSize: '0.82rem', color: '#64748b', whiteSpace: 'nowrap' }}>{o.createdAt ? formatDate(o.createdAt, storeSettings) : '—'}</td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#0f172a', cursor: 'pointer' }} onClick={() => openView('orders', o.id)}>{o.customerName}</div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{o.customerEmail}</div>
                      </td>
                      <td style={{ fontSize: '0.8rem', maxWidth: 210 }}>
                        <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#334155' }} title={o.shippingAddress || ''}>
                          {o.shippingAddress || '—'}
                        </div>
                        <div style={{ color: '#64748b', fontSize: '0.74rem', marginTop: 2 }}>
                          {(o.items?.reduce((s, it) => s + (Number(it.qty) || 0), 0) || o.itemCount || 0)} item(s)
                          {o.trackingNumber ? ` · ${o.carrier ? `${o.carrier} ` : ''}#${o.trackingNumber}` : ''}
                        </div>
                      </td>
                      <td>
                        <div style={{ textTransform: 'uppercase', fontSize: '0.78rem', fontWeight: 600 }}>{o.paymentMethod || 'cod'}</div>
                        <span className={`status-badge ${o.paymentStatus === 'Paid' ? 'delivered' : o.paymentStatus === 'Refunded' ? 'refunded' : o.paymentStatus === 'Failed' ? 'cancelled' : 'pending'}`} style={{ marginTop: 2 }}>
                          {o.paymentStatus || 'Pending'}
                        </span>
                      </td>
                      <td>
                        <select value={o.status} onChange={(e) => openStatusCourierPrompt(o, e.target.value)} className={`admin-status-select status-badge ${(o.status || 'pending').toLowerCase()}`}>
                          <option value="Pending">Pending</option>
                          <option value="Processing">Processing</option>
                          <option value="Shipped">Shipped</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td><b>{money(o.total)}</b></td>
                      <td>
                        <div className="admin-actions-row">
                          <button type="button" className="admin-icon-btn" data-tooltip="View Details" title="View Details" aria-label="View Details" onClick={() => openView('orders', o.id)}>{ActionIcons.view}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && <tr><td colSpan={9} className="admin-empty">No matching orders</td></tr>}
                </tbody>
              </table>
            </div>
            <GridPagination total={filteredOrders.length} page={gridPages.orders} onPageChange={(p) => setGridPage('orders', p)} />
          </div>

          {statusModal && (() => {
            const courierList = (storeSettings?.['shipping.couriers'] || 'UPS, USPS, FedEx, DHL, Amazon Logistics, OnTrac')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
            return (
              <Modal open={true} onClose={() => setStatusModal(null)} title={`Update Order #${statusModal.order.id} Status`}>
                <form
                  className="admin-form-grid"
                  onSubmit={(e) => {
                    e.preventDefault()
                    setStatus(statusModal.order.id, statusModal.status, statusModal.carrier || null, statusModal.trackingNumber || null)
                  }}
                >
                  <div className="field">
                    <label>New Status</label>
                    <select
                      className="admin-input"
                      value={statusModal.status}
                      onChange={(e) => setStatusModal({ ...statusModal, status: e.target.value })}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Processing">Processing</option>
                      <option value="Shipped">Shipped</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Assign Courier</label>
                    <select
                      className="admin-input"
                      value={statusModal.carrier}
                      onChange={(e) => setStatusModal({ ...statusModal, carrier: e.target.value })}
                    >
                      <option value="">Select courier (optional)…</option>
                      {courierList.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label>Tracking Number (optional)</label>
                    <input
                      className="admin-input"
                      placeholder="e.g. 1Z999AA10123456784"
                      value={statusModal.trackingNumber}
                      onChange={(e) => setStatusModal({ ...statusModal, trackingNumber: e.target.value })}
                    />
                  </div>
                  <div className="modal-actions">
                    <button type="button" className="btn-ghost" onClick={() => setStatusModal(null)}>Cancel</button>
                    <button type="submit" className="btn-red">Update Status &amp; Courier</button>
                  </div>
                </form>
              </Modal>
            )
          })()}

          {openModal && openModal.entity === 'orders' && openModal.type === 'view' && (
            <Modal open={true} onClose={closeModals} title={`Order #${(viewOrder ? viewOrder.id : findOrder(openModal.id)?.id) ?? ''}`}>
              <OrderDetailView
                order={viewOrder || findOrder(openModal.id)}
                onClose={closeModals}
                onReload={loadAll}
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
              <p className="admin-subtitle">Manage promo codes, usage limits, and restrictions</p>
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
            {selectedCouponIds.length > 0 && (
              <div style={{ padding: '10px 20px', background: '#eff6ff', borderBottom: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <b>{selectedCouponIds.length} selected</b>
                <button className="admin-btn-sm" onClick={async () => {
                  try { await bulkCouponAction(selectedCouponIds, 'activate'); showSuccess('Coupons activated'); setSelectedCouponIds([]); loadAll() }
                  catch (e) { showError(e.message || 'Bulk activate failed') }
                }}>Activate</button>
                <button className="admin-btn-sm" onClick={async () => {
                  try { await bulkCouponAction(selectedCouponIds, 'deactivate'); showSuccess('Coupons deactivated'); setSelectedCouponIds([]); loadAll() }
                  catch (e) { showError(e.message || 'Bulk deactivate failed') }
                }}>Deactivate</button>
                <button className="admin-btn-sm del" onClick={async () => {
                  if (!window.confirm(`Delete ${selectedCouponIds.length} selected coupon(s)?`)) return
                  try { await bulkCouponAction(selectedCouponIds, 'delete'); showSuccess('Coupons deleted'); setSelectedCouponIds([]); loadAll() }
                  catch (e) { showError(e.message || 'Bulk delete failed') }
                }}>Delete Selected</button>
                <button className="btn-link" onClick={() => setSelectedCouponIds([])}>Clear</button>
              </div>
            )}
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 32 }}>
                      <input
                        type="checkbox"
                        checked={filteredCoupons.length > 0 && selectedCouponIds.length === filteredCoupons.length}
                        onChange={(e) => setSelectedCouponIds(e.target.checked ? filteredCoupons.map((c) => c.id) : [])}
                        aria-label="Select all coupons"
                      />
                    </th>
                    <th>Code &amp; Label</th><th>Discount</th><th>Min Spend</th><th>Usage</th><th>Expiry</th><th>Status</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginate(filteredCoupons, gridPages.coupons, 10).rows.map((c) => {
                    const exp = isExpired(c)
                    return (
                    <tr key={c.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedCouponIds.includes(c.id)}
                          onChange={(e) => setSelectedCouponIds((prev) => e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id))}
                          aria-label={`Select coupon ${c.id}`}
                        />
                      </td>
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
                      <td style={{ fontSize: '0.82rem', color: exp ? '#dc2626' : '#64748b' }}>{c.expiresAt ? formatDate(c.expiresAt, storeSettings) : 'Never'}</td>
                      <td>
                        <span className={`status-badge ${exp ? 'cancelled' : c.isActive ? 'delivered' : 'pending'}`}>
                          {exp ? 'Expired' : c.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className="admin-actions-row">
                          <button type="button" className="admin-icon-btn" data-tooltip="View" title="View" aria-label="View" onClick={() => openView('coupons', c.id)}>{ActionIcons.view}</button>
                          <button type="button" className="admin-icon-btn" data-tooltip="Edit" title="Edit" aria-label="Edit" onClick={() => openEdit('coupons', c.id)}>{ActionIcons.edit}</button>
                          <button type="button" className="admin-icon-btn del" data-tooltip="Delete" title="Delete" aria-label="Delete" onClick={() => openDelete('coupons', c.id, c.code)}>{ActionIcons.del}</button>
                        </div>
                      </td>
                    </tr>
                  )})}
                  {filteredCoupons.length === 0 && <tr><td colSpan={7} className="admin-empty">No matching coupons</td></tr>}
                </tbody>
              </table>
            </div>
            <GridPagination total={filteredCoupons.length} page={gridPages.coupons} onPageChange={(p) => setGridPage('coupons', p)} />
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
                <div><small style={{ color: '#64748b' }}>Expires</small><div><b>{vcp.expiresAt ? formatDate(vcp.expiresAt, storeSettings) : 'Never'}</b></div></div>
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
                  {paginate(banners, gridPages.banners, 10).rows.map((b) => (
                    <tr key={b.id}>
                      <td>{b.title}</td>
                      <td>{b.ctaUrl}</td>
                      <td>{b.sortOrder}</td>
                      <td>{b.isActive ? '✓' : '✗'}</td>
                      <td>
                        <div className="admin-actions-row">
                          <button type="button" className="admin-icon-btn" data-tooltip="View" title="View" aria-label="View" onClick={() => openView('banners', b.id)}>{ActionIcons.view}</button>
                          <button type="button" className="admin-icon-btn" data-tooltip="Edit" title="Edit" aria-label="Edit" onClick={() => openEdit('banners', b.id)}>{ActionIcons.edit}</button>
                          <button type="button" className="admin-icon-btn del" data-tooltip="Delete" title="Delete" aria-label="Delete" onClick={() => openDelete('banners', b.id, b.title)}>{ActionIcons.del}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {banners.length === 0 && <tr><td colSpan={5} className="admin-empty">No banners yet</td></tr>}
                </tbody>
              </table>
            </div>
            <GridPagination total={banners.length} page={gridPages.banners} onPageChange={(p) => setGridPage('banners', p)} />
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

      {/* ───────────────────── REVIEWS MODERATION ───────────────────── */}
      {tab === 'reviews' && (() => {
        const pendingReviews = reviews.filter((r) => !r.isApproved).length
        const approvedReviews = reviews.filter((r) => r.isApproved).length
        const filteredReviews = reviews.filter((r) => {
          if (reviewFilter === 'pending') return !r.isApproved
          if (reviewFilter === 'approved') return r.isApproved
          return true
        })
        const vr = openModal?.entity === 'reviews' && openModal?.type === 'view' ? findReview(openModal.id) : null
        return (
        <>
          <div className="admin-page-header">
            <h1>Reviews Moderation ({reviews.length})</h1>
            <p className="admin-subtitle">Approve or reject guest &amp; customer product reviews before they appear on the storefront</p>
          </div>
          <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Total Reviews</small><div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{reviews.length}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#d97706' }}>Pending Approval</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#d97706' }}>{pendingReviews}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#059669' }}>Approved</small><div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#059669' }}>{approvedReviews}</div></div>
          </div>
          <div className="admin-card">
            <div className="admin-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h3 style={{ margin: 0 }}>All Reviews ({filteredReviews.length})</h3>
              <select className="admin-input" style={{ maxWidth: 180 }} value={reviewFilter} onChange={(e) => setReviewFilter(e.target.value)}>
                <option value="all">All Reviews</option>
                <option value="pending">Pending Approval</option>
                <option value="approved">Approved</option>
              </select>
            </div>
            {selectedReviewIds.length > 0 && (
              <div style={{ padding: '10px 20px', background: '#eff6ff', borderBottom: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <b>{selectedReviewIds.length} selected</b>
                <button className="admin-btn-sm" onClick={async () => {
                  try { await bulkReviewAction(selectedReviewIds, 'approve'); showSuccess('Reviews approved'); setSelectedReviewIds([]); loadAll() }
                  catch (e) { showError(e.message || 'Bulk approve failed') }
                }}>Approve Selected</button>
                <button className="admin-btn-sm" onClick={async () => {
                  try { await bulkReviewAction(selectedReviewIds, 'reject'); showSuccess('Reviews hidden'); setSelectedReviewIds([]); loadAll() }
                  catch (e) { showError(e.message || 'Bulk reject failed') }
                }}>Unapprove Selected</button>
                <button className="admin-btn-sm del" onClick={async () => {
                  if (!window.confirm(`Delete ${selectedReviewIds.length} selected review(s)?`)) return
                  try { await bulkReviewAction(selectedReviewIds, 'delete'); showSuccess('Reviews deleted'); setSelectedReviewIds([]); loadAll() }
                  catch (e) { showError(e.message || 'Bulk delete failed') }
                }}>Delete Selected</button>
                <button className="btn-link" onClick={() => setSelectedReviewIds([])}>Clear</button>
              </div>
            )}
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 32 }}>
                      <input
                        type="checkbox"
                        checked={filteredReviews.length > 0 && selectedReviewIds.length === filteredReviews.length}
                        onChange={(e) => setSelectedReviewIds(e.target.checked ? filteredReviews.map((r) => r.id) : [])}
                        aria-label="Select all reviews"
                      />
                    </th>
                    <th>Product</th><th>Reviewer</th><th>Rating</th><th>Review &amp; Photo</th><th>Status</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginate(filteredReviews, gridPages.reviews, 10).rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedReviewIds.includes(r.id)}
                          onChange={(e) => setSelectedReviewIds((prev) => e.target.checked ? [...prev, r.id] : prev.filter((x) => x !== r.id))}
                          aria-label={`Select review ${r.id}`}
                        />
                      </td>
                      <td><b>{r.productTitle || `#${r.productId}`}</b></td>
                      <td>{r.displayName}</td>
                      <td style={{ color: '#f59e0b', whiteSpace: 'nowrap' }}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</td>
                      <td>
                        <div style={{ maxWidth: 300 }}>{r.body}</div>
                        {r.imageUrl && (
                          <a href={r.imageUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: 4 }}>
                            <img src={r.imageUrl} alt="Review attachment" style={{ width: 42, height: 42, objectFit: 'cover', borderRadius: 6, border: '1px solid #cbd5e1' }} />
                          </a>
                        )}
                      </td>
                      <td>
                        <span className={`status-badge ${r.isApproved ? 'delivered' : 'pending'}`}>
                          {r.isApproved ? 'Approved' : 'Pending'}
                        </span>
                      </td>
                      <td>
                        <div className="admin-actions-row">
                          {!r.isApproved ? (
                            <button
                              type="button"
                              className="admin-icon-btn ok"
                              data-tooltip="Approve"
                              title="Approve"
                              aria-label="Approve"
                              onClick={async () => {
                                try { await approveAdminReview(r.id); showSuccess('Review approved'); loadAll() }
                                catch (e) { showError(e.message || 'Failed to approve') }
                              }}
                            >
                              {ActionIcons.check}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="admin-icon-btn"
                              data-tooltip="Unapprove"
                              title="Unapprove"
                              aria-label="Unapprove"
                              onClick={async () => {
                                try { await rejectAdminReview(r.id); showSuccess('Review hidden'); loadAll() }
                                catch (e) { showError(e.message || 'Failed to reject') }
                              }}
                            >
                              {ActionIcons.hide}
                            </button>
                          )}
                          <button type="button" className="admin-icon-btn" data-tooltip="View" title="View" aria-label="View" onClick={() => openView('reviews', r.id)}>{ActionIcons.view}</button>
                          <button type="button" className="admin-icon-btn del" data-tooltip="Delete" title="Delete" aria-label="Delete" onClick={() => openDelete('reviews', r.id, r.displayName)}>{ActionIcons.del}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredReviews.length === 0 && <tr><td colSpan={6} className="admin-empty">No matching reviews</td></tr>}
                </tbody>
              </table>
            </div>
            <GridPagination total={filteredReviews.length} page={gridPages.reviews} onPageChange={(p) => setGridPage('reviews', p)} />
          </div>

          {vr && (
            <Modal open={true} onClose={closeModals} title="Review Details">
              <div className="admin-view-details">
                <p><strong>Product:</strong> {vr.productTitle || `#${vr.productId}`}</p>
                <p><strong>Name:</strong> {vr.displayName}</p>
                <p><strong>Rating:</strong> {'★'.repeat(vr.rating)}{'☆'.repeat(5 - (vr.rating || 0))}</p>
                <p><strong>Status:</strong> {vr.isApproved ? 'Approved' : 'Pending Approval'}</p>
                <p><strong>Body:</strong> {vr.body}</p>
                {vr.imageUrl && <p><img src={vr.imageUrl} alt="Review photo" style={{ maxWidth: 160, borderRadius: 8, border: '1px solid #cbd5e1' }} /></p>}
              </div>
              <div className="modal-actions">
                <button className="btn-link" onClick={closeModals}>Close</button>
              </div>
            </Modal>
          )}
        </>
        )
      })()}

      {/* ───────────────────── PAYMENTS ───────────────────── */}
      {tab === 'payments' && (
        <PaymentsManager showError={showError} />
      )}

      {/* ───────────────────── FULFILLMENT ───────────────────── */}
      {tab === 'fulfillment' && (
        <FulfillmentManager
          onOpenOrder={(orderId) => { setTab('orders'); openView('orders', orderId) }}
          showSuccess={showSuccess}
          showError={showError}
        />
      )}

      {/* ───────────────────── EMAIL CENTER ───────────────────── */}
      {tab === 'emails' && (
        <EmailCenterManager
          onOpenSettings={() => setTab('settings')}
          showSuccess={showSuccess}
          showError={showError}
        />
      )}

      {/* ───────────────────── REPORTS ───────────────────── */}
      {tab === 'reports' && (
        <ReportsManager showError={showError} />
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

      {/* ───────────────────── SHIPPING ZONES ───────────────────── */}
      {tab === 'shipping_zones' && (
        <ShippingZoneManager
          settings={settings}
          showSuccess={showSuccess}
          showError={showError}
          onSaveBulk={async (payload) => {
            await updateSettings(payload)
            await loadSettings()
            await invalidateCache?.()
          }}
        />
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

function ProductForm({ mode, data, categories = [], brands = [], onSave, onCancel }) {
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
  const randomFiveDigitSku = () => String(Math.floor(10000 + Math.random() * 90000))
  const [form, setForm] = useState({
    title: data?.title || '',
    sku: data?.sku || randomFiveDigitSku(),
    description: data?.description || '',
    price: data?.price ? String(data.price) : '',
    oldPrice: data?.oldPrice ? String(data.oldPrice) : '',
    discount: data?.discount ? String(data.discount) : '0',
    stock: data?.stock ? String(data.stock) : '0',
    freeShipping: data?.freeShipping ?? true,
    isHot: Boolean(data?.isHot),
    isFeatured: Boolean(data?.isFeatured),
    isNew: Boolean(data?.isNew),
    image: data?.image || '',
    videoUrl: data?.videoUrl || '',
    categorySlug: data?.categorySlug || '',
    categorySlugs: Array.isArray(data?.categorySlugs) ? data.categorySlugs : (data?.categorySlug ? [data.categorySlug] : []),
    brandId: data?.brandId ? String(data.brandId) : '',
    colors: (data?.colors ?? []).map((c) => ({ name: c.name || '', hex: c.hex || '#000000' })),
    sizes: (data?.sizes ?? []).slice(),
    tiers: (data?.priceTiers ?? []).map((t) => ({ minQty: String(t.minQty), price: String(t.price) })),
    variantPrices: (data?.variantPrices ?? []).map((v) => ({ size: v.size || '', color: v.color || '', price: String(v.price ?? '') })),
  })
  const { settings: storeSettings } = useSettings()
  const recW = Number(storeSettings?.['images.recommended_width'] || 800)
  const recH = Number(storeSettings?.['images.recommended_height'] || 800)
  const strictImg = storeSettings?.['images.strict_validation'] === 'true'
  const [images, setImages] = useState(initialImages)
  const [queuedFiles, setQueuedFiles] = useState([]) // [{ file, preview }] for create mode
  const [brandQuery, setBrandQuery] = useState('')
  const [brandOpen, setBrandOpen] = useState(false)
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const ch = (e) => { const { name, value } = e.target; setForm((prev) => ({ ...prev, [name]: value })) }
  const chNum = (name) => (e) => { const { value } = e.target; setForm((prev) => ({ ...prev, [name]: value })) }
  const onColorsChange = (colorsJson) => setForm((prev) => ({ ...prev, colors: parseColors(colorsJson) }))
  const onSizesChange = (sizesJson) => setForm((prev) => ({ ...prev, sizes: parseSizes(sizesJson) }))

  const validate = () => {
    const errors = []
    if (!form.title.trim()) errors.push('Title is required')
    if (form.sku.trim() && !/^\d{4,12}$/.test(form.sku.trim())) errors.push('SKU must be at least 4 digits (4–12 digits)')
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
        sku: (form.sku || '').trim() || null,
        description: form.description.trim(),
        price: Number(form.price),
        oldPrice: form.oldPrice ? Number(form.oldPrice) : 0,
        discount: Number(form.discount || 0),
        stock: Number(form.stock),
        freeShipping: form.freeShipping,
        isHot: Boolean(form.isHot),
        isFeatured: Boolean(form.isFeatured),
        isNew: Boolean(form.isNew),
        image: img,
        videoUrl: (form.videoUrl || "").trim() || null,
        queuedFiles: queuedFiles.map((q) => q.file),
        categorySlug: form.categorySlug.trim(),
        categorySlugs: Array.from(new Set([form.categorySlug.trim(), ...(form.categorySlugs || [])].filter(Boolean))),
        BrandId: form.brandId ? Number(form.brandId) : null,
        ColorsJson: JSON.stringify(form.colors.map(c => ({ name: c.name, hex: c.hex }))),
        SizesJson: JSON.stringify(form.sizes),
        VariantPricesJson: JSON.stringify(
          form.variantPrices
            .filter((v) => (v.size || v.color) && Number(v.price) > 0)
            .map((v) => ({ size: v.size.trim(), color: v.color.trim(), price: Number(v.price) }))
        ),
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
        <div className="field">
          <label htmlFor="prod-sku">SKU (min 4 digits, auto-generated)</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              id="prod-sku"
              className="admin-input"
              name="sku"
              value={form.sku}
              onChange={(e) => setForm((prev) => ({ ...prev, sku: e.target.value.replace(/\D/g, '').slice(0, 12) }))}
              maxLength={12}
              inputMode="numeric"
              placeholder="Min 4-digit SKU (auto-generated)"
            />
            <button
              type="button"
              className="admin-btn-sm"
              onClick={() => setForm((prev) => ({ ...prev, sku: randomFiveDigitSku() }))}
              style={{ whiteSpace: 'nowrap', padding: '8px 12px' }}
            >
              ↻ Regenerate
            </button>
          </div>
        </div>
        {(() => {
          const selectedBrand = form.brandId
            ? (brands.find((b) => String(b.id) === form.brandId) || (data?.brandId && String(data.brandId) === form.brandId ? { id: data.brandId, name: data.brandName, logoUrl: data.brandLogoUrl, isActive: data.brandIsActive } : null))
            : null
          const activeBrands = brands.filter((b) => b.isActive && !b.isDeleted && (!brandQuery.trim() || b.name.toLowerCase().includes(brandQuery.trim().toLowerCase())))
          return (
            <div className="wp-field" style={{ position: 'relative', marginBottom: 10 }}>
              <label>Brand (Optional)</label>
              {selectedBrand ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: 8, background: '#f8fafc' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {selectedBrand.logoUrl && <img src={selectedBrand.logoUrl} alt="" style={{ width: 22, height: 22, borderRadius: 4, objectFit: 'cover' }} />}
                    <b>{selectedBrand.name}</b>
                    {selectedBrand.isActive === false && (
                      <span style={{ background: '#fef3c7', color: '#92400e', fontSize: '0.75rem', padding: '2px 8px', borderRadius: 99, fontWeight: 600 }}>
                        ⚠ Inactive brand — preserved; pick an active brand or remove
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="admin-btn-sm del"
                    onClick={() => { setForm((prev) => ({ ...prev, brandId: '' })); setBrandQuery('') }}
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    className="admin-input"
                    placeholder="Search active brands…"
                    value={brandQuery}
                    onFocus={() => setBrandOpen(true)}
                    onBlur={() => setTimeout(() => setBrandOpen(false), 160)}
                    onChange={(e) => { setBrandQuery(e.target.value); setBrandOpen(true) }}
                  />
                  {brandOpen && (
                    <div style={{ position: 'absolute', left: 0, right: 0, top: '100%', zIndex: 35, marginTop: 4, maxHeight: 180, overflowY: 'auto', background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, boxShadow: '0 10px 25px rgba(15,23,42,0.12)' }}>
                      {activeBrands.length === 0 ? (
                        <div style={{ padding: '8px 12px', fontSize: '0.84rem', color: '#64748b' }}>No matching active brands</div>
                      ) : activeBrands.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault()
                            setForm((prev) => ({ ...prev, brandId: String(b.id) }))
                            setBrandQuery('')
                            setBrandOpen(false)
                          }}
                          style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left', padding: '8px 12px', border: 0, borderBottom: '1px solid #f1f5f9', background: '#fff', cursor: 'pointer', fontSize: '0.88rem' }}
                        >
                          {b.logoUrl ? <img src={b.logoUrl} alt="" style={{ width: 20, height: 20, borderRadius: 4, objectFit: 'cover' }} /> : <span>🏷️</span>}
                          <span>{b.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )
        })()}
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
              <label>Upload Product Images (Multiple — Recommended {recW}×{recH} px{strictImg ? ', minimum enforced' : ''})</label>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="admin-input"
                onChange={async (e) => {
                  const files = Array.from(e.target.files || [])
                  for (const file of files) {
                    const url = URL.createObjectURL(file)
                    if (strictImg) {
                      const ok = await new Promise((resolve) => {
                        const im = new Image()
                        im.onload = () => resolve(im.naturalWidth >= recW && im.naturalHeight >= recH)
                        im.onerror = () => resolve(false)
                        im.src = url
                      })
                      if (!ok) {
                        URL.revokeObjectURL(url)
                        setErr(`Image "${file.name}" is smaller than the predefined ${recW}×${recH} px minimum.`)
                        continue
                      }
                    }
                    setQueuedFiles((prev) => [...prev, { file, preview: url }])
                  }
                  e.target.value = ''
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
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 8 }}>
          <label className="admin-form-check">
            <input
              type="checkbox"
              checked={form.freeShipping}
              onChange={(e) => setForm({ ...form, freeShipping: e.target.checked })}
            />
            Free shipping
          </label>
          <label className="admin-form-check">
            <input
              type="checkbox"
              checked={form.isHot}
              onChange={(e) => setForm({ ...form, isHot: e.target.checked })}
            />
            🔥 Hot Product
          </label>
          <label className="admin-form-check">
            <input
              type="checkbox"
              checked={form.isFeatured}
              onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
            />
            ⭐ Featured Product
          </label>
          <label className="admin-form-check">
            <input
              type="checkbox"
              checked={form.isNew}
              onChange={(e) => setForm({ ...form, isNew: e.target.checked })}
            />
            ✨ New Product
          </label>
        </div>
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

      <div className="admin-form-section">
        <div className="admin-form-section-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Size &amp; Color Price Variations (Optional)</span>
          <button
            type="button"
            className="admin-btn-sm"
            onClick={() => setForm((p) => ({ ...p, variantPrices: [...p.variantPrices, { size: '', color: '', price: '' }] }))}
          >
            + Add Variation Price
          </button>
        </div>
        {form.variantPrices.length === 0 ? (
          <p className="form-hint">Leave empty to use the base price for all sizes and colors.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {form.variantPrices.map((vp, idx) => (
              <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <select
                  className="admin-input"
                  style={{ flex: 1, minWidth: 110 }}
                  value={vp.size}
                  onChange={(e) => {
                    const next = [...form.variantPrices]
                    next[idx] = { ...vp, size: e.target.value }
                    setForm((p) => ({ ...p, variantPrices: next }))
                  }}
                >
                  <option value="">Any Size</option>
                  {form.sizes.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <select
                  className="admin-input"
                  style={{ flex: 1, minWidth: 110 }}
                  value={vp.color}
                  onChange={(e) => {
                    const next = [...form.variantPrices]
                    next[idx] = { ...vp, color: e.target.value }
                    setForm((p) => ({ ...p, variantPrices: next }))
                  }}
                >
                  <option value="">Any Color</option>
                  {form.colors.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="admin-input"
                  style={{ width: 110 }}
                  placeholder="Price $"
                  value={vp.price}
                  onChange={(e) => {
                    const next = [...form.variantPrices]
                    next[idx] = { ...vp, price: e.target.value }
                    setForm((p) => ({ ...p, variantPrices: next }))
                  }}
                />
                <button
                  type="button"
                  className="admin-btn-sm del"
                  onClick={() => setForm((p) => ({ ...p, variantPrices: p.variantPrices.filter((_, i) => i !== idx) }))}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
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
  const { settings: storeSettings } = useSettings()
  const recW = Number(storeSettings?.['images.recommended_width'] || 800)
  const recH = Number(storeSettings?.['images.recommended_height'] || 800)
  const strictImg = storeSettings?.['images.strict_validation'] === 'true'
  const [form, setForm] = useState({
    name: data?.name || '',
    icon: data?.icon || '📦',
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
        sizes: [],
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
        <label>Category Image (Single Image — Recommended {recW}×{recH} px{strictImg ? ', minimum enforced' : ''})</label>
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
              Upload 1 image (JPG, PNG, WebP). Recommended: 400×400 px (1:1 square).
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
    if (form.sku.trim() && !/^\d{4,12}$/.test(form.sku.trim())) errors.push('SKU must be at least 4 digits (4–12 digits)')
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
