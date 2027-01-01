import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { formatDate } from '../utils/format.js'

const navGroups = [
  {
    title: 'Overview',
    items: [
      { key: 'dashboard', to: '/admin', label: 'Dashboard', icon: '📊' },
    ],
  },
  {
    title: 'Storefront & Catalog',
    items: [
      { key: 'products', to: '/admin?tab=products', label: 'Products', icon: '📦' },
      { key: 'categories', to: '/admin?tab=categories', label: 'Categories', icon: '🗂️' },
      { key: 'brands', to: '/admin?tab=brands', label: 'Brands', icon: '🏷️' },
      { key: 'inventory', to: '/admin?tab=inventory', label: 'Inventory', icon: '📈' },
      { key: 'coupons', to: '/admin?tab=coupons', label: 'Coupons', icon: '🎟️' },
      { key: 'reviews', to: '/admin?tab=reviews', label: 'Reviews', icon: '⭐' },
    ],
  },
  {
    title: 'Sales & Customers',
    items: [
      { key: 'orders', to: '/admin?tab=orders', label: 'Orders', icon: '🧾' },
      { key: 'fulfillment', to: '/admin?tab=fulfillment', label: 'Logistics & Couriers', icon: '🚚' },
      { key: 'shipping_zones', to: '/admin?tab=shipping_zones', label: 'Shipping Zones', icon: '🗺️' },
      { key: 'payments', to: '/admin?tab=payments', label: 'Payments', icon: '💳' },
      { key: 'reports', to: '/admin?tab=reports', label: 'Reports', icon: '📉' },
      { key: 'emails', to: '/admin?tab=emails', label: 'Email Center', icon: '✉️' },
      { key: 'support', to: '/admin?tab=support', label: 'Support & Disputes', icon: '💬' },
      { key: 'users', to: '/admin?tab=users', label: 'Customers & Roles', icon: '👥' },
    ],
  },
  {
    title: 'Appearance & CMS',
    items: [
      { key: 'pages', to: '/admin?tab=pages', label: 'Pages', icon: '📄' },
      { key: 'menus', to: '/admin?tab=menus', label: 'Menus', icon: '🧭' },
      { key: 'banners', to: '/admin?tab=banners', label: 'Banners', icon: '🖼️' },
    ],
  },
  {
    title: 'System',
    items: [
      { key: 'audit', to: '/admin?tab=audit', label: 'Audit Logs', icon: '🛡️' },
      { key: 'settings', to: '/admin?tab=settings', label: 'Settings', icon: '⚙️' },
    ],
  },
]

const TAB_TITLES = Object.fromEntries(
  navGroups.flatMap((g) => g.items.map((it) => [it.key, it.label]))
)

export default function AdminLayout({ children, activeTab, onTabChange, allowedTabs = null }) {
  const { user, logout } = useAuth()
  const { settings } = useSettings()
  const { search } = useLocation()
  const nav = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [themeMenuOpen, setThemeMenuOpen] = useState(false)
  const themeMenuRef = useRef(null)
  const [themeMode, setThemeMode] = useState(() => {
    try {
      const saved = localStorage.getItem('tricon-admin-theme')
      return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system'
    } catch {
      return 'system'
    }
  })
  const [systemDark, setSystemDark] = useState(() => {
    try { return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false } catch { return false }
  })

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mq) return
    const onChange = (e) => setSystemDark(e.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    if (!themeMenuOpen) return
    const onDocClick = (e) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target)) setThemeMenuOpen(false)
    }
    const onKey = (e) => { if (e.key === 'Escape') setThemeMenuOpen(false) }
    document.addEventListener('mousedown', onDocClick)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      window.removeEventListener('keydown', onKey)
    }
  }, [themeMenuOpen])

  const selectTheme = (mode) => {
    setThemeMode(mode)
    setThemeMenuOpen(false)
    try { localStorage.setItem('tricon-admin-theme', mode) } catch {}
  }

  const dark = themeMode === 'dark' || (themeMode === 'system' && systemDark)

  const siteTitle = settings?.['site.title'] || 'Tricon'
  const sp = new URLSearchParams(search)
  const currentTab = activeTab || sp.get('tab') || 'dashboard'
  const currentTitle = TAB_TITLES[currentTab] || 'Dashboard'
  const initial = (user?.name || user?.email || 'A')[0].toUpperCase()

  const handleNavItem = (item) => {
    nav(item.to)
    onTabChange?.(item.key)
    setMobileOpen(false)
  }

  return (
    <div className={`admin-shell${dark ? ' admin-dark' : ''}`}>
      {mobileOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`admin-modern-sidebar${collapsed ? ' collapsed' : ''}${mobileOpen ? ' mobile-open' : ''}`}>
        <div className="ams-brand">
          <div className="ams-brand-mark">{siteTitle[0]?.toUpperCase() || 'T'}</div>
          <div className="ams-brand-copy">
            <strong>{siteTitle}</strong>
            <small>Commerce Studio</small>
          </div>
          <button
            type="button"
            className="ams-collapse-btn"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? '›' : '‹'}
          </button>
        </div>

        <nav className="ams-nav" aria-label="Admin navigation">
          {navGroups.map((group) => {
            const visibleItems = Array.isArray(allowedTabs)
              ? group.items.filter((it) => allowedTabs.includes(it.key))
              : group.items
            if (visibleItems.length === 0) return null
            return (
            <div className="ams-group" key={group.title}>
              <div className="ams-group-title">{group.title}</div>
              {visibleItems.map((item) => {
                const active = currentTab === item.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={`ams-nav-item${active ? ' active' : ''}`}
                    onClick={() => handleNavItem(item)}
                    title={collapsed ? item.label : undefined}
                  >
                    <span className="ams-icon" aria-hidden="true">{item.icon}</span>
                    <span className="ams-label">{item.label}</span>
                  </button>
                )
              })}
            </div>
            )
          })}
        </nav>

        <div className="ams-footer">
          <Link to="/" className="ams-store-link" title="View Live Store">
            <span className="ams-icon" aria-hidden="true">↗</span>
            <span className="ams-label">View Live Store</span>
          </Link>
          <div className="ams-user">
            <div className="ams-avatar">{initial}</div>
            <div className="ams-user-info">
              <strong>{user?.name || 'Admin'}</strong>
              <small>{user?.role || 'Admin'}</small>
            </div>
            <button
              type="button"
              className="ams-logout-btn"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
            >
              ⎋
            </button>
          </div>
        </div>
      </aside>

      <div className={`admin-modern-main${collapsed ? ' expanded' : ''}`}>
        <header className="amm-topbar">
          <div className="amm-topbar-left">
            <button
              type="button"
              className="amm-hamburger"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle menu"
            >
              ☰
            </button>
            <div className="amm-breadcrumb">
              <span className="amm-crumb-root">{siteTitle}</span>
              <span className="amm-crumb-sep">/</span>
              <strong>{currentTitle}</strong>
            </div>
          </div>
          <div className="amm-topbar-right">
            <div className="amm-theme-wrap" ref={themeMenuRef}>
              <button
                type="button"
                className="amm-theme-btn"
                onClick={() => setThemeMenuOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={themeMenuOpen}
                aria-label="Theme mode"
                title="Change theme mode"
              >
                {themeMode === 'light' ? '☀️ Light' : themeMode === 'dark' ? '🌙 Dark' : '💻 System'} <span aria-hidden="true">▾</span>
              </button>
              {themeMenuOpen && (
                <div className="amm-theme-menu" role="menu" aria-label="Theme options">
                  {[
                    ['light', '☀️', 'Light'],
                    ['dark', '🌙', 'Dark'],
                    ['system', '💻', 'System'],
                  ].map(([val, icon, label]) => (
                    <button
                      key={val}
                      type="button"
                      role="menuitemradio"
                      aria-checked={themeMode === val}
                      className={`amm-theme-option${themeMode === val ? ' active' : ''}`}
                      onClick={() => selectTheme(val)}
                    >
                      <span>{icon} {label}</span>
                      {themeMode === val && <span aria-hidden="true">✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Link to="/" className="amm-view-store" target="_blank" rel="noopener noreferrer">
              View Store ↗
            </Link>
            <span className="amm-date">
              {formatDate(new Date())}
            </span>
          </div>
        </header>

        <main className="amm-content">{children}</main>
      </div>
    </div>
  )
}
