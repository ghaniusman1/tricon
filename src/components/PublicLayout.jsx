import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { SERVICE_LINKS, ABOUT_LINKS } from '../data/infoLinks.js'
import { useSettings } from '../context/SettingsContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'
import { useWishlist } from '../context/WishlistContext.jsx'
import { useCategories } from '../hooks.js'
import { getMenus } from '../api/index.js'

function UsFlagIcon() {
  return (
    <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden="true" style={{ borderRadius: 2, flexShrink: 0, display: 'inline-block', verticalAlign: 'middle' }}>
      <rect width="18" height="12" fill="#b22234" />
      <path d="M0 1.85h18M0 3.7h18M0 5.55h18M0 7.4h18M0 9.25h18M0 11.1h18" stroke="#fff" strokeWidth="0.92" />
      <rect width="7.2" height="6.46" fill="#3c3b6e" />
    </svg>
  )
}

const DEFAULT_HEADER_MENU = [
  { label: 'Home', url: '/' },
  { label: 'All Products', url: '/products' },
  { label: 'SuperDeals', url: '/products?deal=1' },
  { label: 'Best Sellers', url: '/products?sort=sold' },
  { label: 'Free Shipping', url: '/products?free=1' },
  { label: 'New Arrivals', url: '/products?sort=new' },
]

function parseMenuItems(menu) {
  if (!menu?.itemsJson) return []
  try {
    const parsed = JSON.parse(menu.itemsJson)
    if (!Array.isArray(parsed)) return []
    return [...parsed].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  } catch {
    return []
  }
}

function SmartLink({ item, className, children, onClick }) {
  const url = item.url || '/'
  const label = children ?? item.label
  const isExternal = /^https?:\/\//i.test(url)
  if (isExternal || item.newTab) {
    return (
      <a
        href={url}
        className={className}
        onClick={onClick}
        target={item.newTab ? '_blank' : undefined}
        rel={item.newTab ? 'noopener noreferrer' : undefined}
      >
        {label}
      </a>
    )
  }
  return <Link to={url} className={className} onClick={onClick}>{label}</Link>
}

export default function PublicLayout() {
  const { settings, loading } = useSettings()
  const { user, logout, isAdmin } = useAuth()
  const { count } = useCart()
  const { count: wishCount } = useWishlist()
  const { pathname, search } = useLocation()
  const nav = useNavigate()
  const [query, setQuery] = useState('')
  const [searchCat, setSearchCat] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [drawerTab, setDrawerTab] = useState('menu')
  const [menus, setMenus] = useState([])
  const [clickedNavIdx, setClickedNavIdx] = useState(null)
  const { data: allCategories } = useCategories()

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [pathname, search])

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKey = (e) => { if (e.key === 'Escape') setMobileMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileMenuOpen])

  useEffect(() => {
    getMenus()
      .then((list) => setMenus(Array.isArray(list) ? list.filter((m) => m.isActive) : []))
      .catch(() => setMenus([]))
  }, [])

  const siteTitle = settings?.['site.title'] || 'Tricon'
  const siteLogo = settings?.['site.logo'] || 'tricon.'
  const siteLogoUrl = settings?.['site.logo_url'] || ''
  const siteDescription = settings?.['site.description'] || 'Millions of products, great prices and fast, protected delivery to your door.'
  const contactEmail = settings?.['contact.email'] || 'support@tricon.com'
  const shippingThreshold = settings?.['shipping.free_threshold'] || '10'
  const returnDays = settings?.['shipping.return_days'] || '30'
  const topbarText = settings?.['topbar.text'] || `Free shipping on orders over US $${shippingThreshold} · ${returnDays}-day easy returns`
  const paymentBadges = (settings?.['footer.payments'] || 'VISA, MC, PayPal, COD')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const copyright = settings?.['site.copyright']?.replace('{year}', new Date().getFullYear().toString()) || `© ${new Date().getFullYear()} Tricon. All rights reserved.`

  const trust = [
    ['🚚', 'Free Shipping', `On orders over US $${shippingThreshold}`],
    ['↩', `${returnDays}-Day Returns`, 'Easy, no-hassle refunds'],
    ['🛡', 'Buyer Protection', 'Money-back guarantee'],
    ['💬', '24/7 Support', "We're here to help"],
  ]

  // Dynamic header menu (with graceful fallback to default items)
  const headerMenuRecord = menus.find((m) => m.location === 'header')
  const headerItems = headerMenuRecord ? parseMenuItems(headerMenuRecord) : []
  const rawNavLinks = headerItems.length > 0 ? headerItems : DEFAULT_HEADER_MENU
  const navLinks = rawNavLinks.map((it) => (
    it.label?.trim().toLowerCase() === 'categories' && (!it.url || it.url === '/products')
      ? { ...it, url: '/categories' }
      : it
  ))

  // Dynamic footer columns (use DB menus matching footer-* if configured)
  const defaultCols = [
    {
      location: 'footer-shop',
      title: 'Shop',
      items: [
        { label: 'All products', url: '/products' },
        { label: 'SuperDeals', url: '/products?deal=1' },
        { label: 'Best sellers', url: '/products?sort=sold' },
        { label: 'New arrivals', url: '/products?sort=new' },
        { label: 'Free shipping', url: '/products?free=1' },
      ],
    },
    {
      location: 'footer-service',
      title: 'Customer Service',
      items: SERVICE_LINKS.map(([label, url]) => ({ label, url })),
    },
    {
      location: 'footer-about',
      title: 'About Tricon',
      items: ABOUT_LINKS.map(([label, url]) => ({ label, url })),
    },
  ]

  const footerCols = defaultCols.map((col) => {
    const dbMenu = menus.find((m) => m.location === col.location)
    if (!dbMenu) return col
    const items = parseMenuItems(dbMenu)
    return items.length > 0 ? { location: col.location, title: dbMenu.name || col.title, items } : col
  })

  // Also include the general "footer" menu if configured in DB
  const generalFooterMenu = menus.find((m) => m.location === 'footer')
  if (generalFooterMenu) {
    const generalItems = parseMenuItems(generalFooterMenu)
    if (generalItems.length > 0) {
      footerCols.push({
        location: 'footer',
        title: generalFooterMenu.name || 'More Links',
        items: generalItems,
      })
    }
  }

  const dynamicSocials = (() => {
    try {
      const parsed = JSON.parse(settings?.['social.accounts_json'] || '[]')
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((s) => s?.url).map((s) => [s.icon || s.name?.slice(0, 2) || '•', s.name || 'Social', s.url])
      }
    } catch { /* fallback below */ }
    return [
      ['f', 'Facebook', settings?.['social.facebook']],
      ['ig', 'Instagram', settings?.['social.instagram']],
      ['x', 'X', settings?.['social.x']],
      ['▶', 'YouTube', settings?.['social.youtube']],
    ]
  })()
  const socials = dynamicSocials

  const currentUrl = `${pathname}${search}`
  const isActiveLink = (url) => {
    if (!url) return false
    if (url === '/') return pathname === '/'
    return currentUrl === url || (pathname === url && !search)
  }
  // Highlight at most ONE nav item; if multiple items share a URL (e.g. Products & Categories -> /products),
  // prefer the item the user actually clicked.
  const activeNavIdx = (clickedNavIdx !== null && navLinks[clickedNavIdx] && isActiveLink(navLinks[clickedNavIdx].url))
    ? clickedNavIdx
    : navLinks.findIndex((it) => isActiveLink(it.url))

  const handleSearch = (e) => {
    e.preventDefault()
    const p = new URLSearchParams()
    if (query.trim()) p.set('q', query.trim())
    if (searchCat) p.set('cat', searchCat)
    nav(`/products?${p.toString()}`)
  }

  const canAccessDashboard = isAdmin || user?.role === 'Editor'

  if (loading) return null

  return (
    <>
      <header className="public-header amz-header">
        <div className="topbar">
          <div className="container">
            <span className="topbar-loc"><UsFlagIcon /> Deliver to <b>United States</b> · English · USD</span>
            <span className="topbar-promo">{topbarText}</span>
          </div>
        </div>
        <div className="container head-main amz-head-main">
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(true)}
          >
            ☰
          </button>
          <Link to="/" className="logo">
            {siteLogoUrl ? <img src={siteLogoUrl} alt={siteTitle} style={{ maxHeight: 36, display: 'block' }} /> : siteLogo}
          </Link>
          <form className="search amz-search" onSubmit={handleSearch}>
            <select
              className="amz-search-cat"
              aria-label="Search category"
              value={searchCat}
              onChange={(e) => setSearchCat(e.target.value)}
            >
              <option value="">All</option>
              {(allCategories || []).map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${siteTitle}...`}
            />
            <button type="submit" aria-label="Search">🔍</button>
          </form>
          <div className="head-actions">
            {user ? (
              <>
                <Link to="/profile" className="act txt" aria-label="My account">
                  <small>Hello, {user.name?.split(' ')[0] || 'User'}</small><b>Account &amp; Orders</b>
                </Link>
                {canAccessDashboard && (
                  <Link to="/admin" className="act txt" aria-label="Admin dashboard">
                    <small>{user.role}</small><b>Dashboard</b>
                  </Link>
                )}
                <button type="button" className="act act-signout" onClick={() => { logout(); nav('/signup') }} aria-label="Sign out">Sign out</button>
              </>
            ) : (
              <Link to="/signup" className="act" aria-label="Sign in or register">
                <span className="txt"><small>Hello, Sign in</small><b>Account &amp; Lists</b></span>
              </Link>
            )}
            {user && (
              <Link to="/wishlist" className="act" aria-label={`Wishlist, ${wishCount} items`}>
                <span className="ic">♥{wishCount > 0 && <em className="badge">{wishCount}</em>}</span>
              </Link>
            )}
            <Link to="/cart" className="act cart" aria-label={`Cart, ${count} items`}>
              <span className="ic">🛒{count > 0 && <em className="badge">{count}</em>}</span>
            </Link>
          </div>
        </div>
        <nav className="catnav amz-catnav" aria-label="Main">
          <div className="container">
            <button type="button" className="amz-all-btn" onClick={() => setMobileMenuOpen(true)}>
              ☰ All
            </button>
            {navLinks.map((item, idx) => {
              const hasChildren = Array.isArray(item.children) && item.children.length > 0
              const active = idx === activeNavIdx
              if (hasChildren) {
                return (
                  <div className="nav-dd-wrap" key={`${item.label}-${idx}`}>
                    <SmartLink item={item} className={`nav-dd-trigger${active ? ' active' : ''}`} onClick={() => setClickedNavIdx(idx)}>
                      {item.label} <span className="nav-caret">▾</span>
                    </SmartLink>
                    <div className="nav-dd-menu" role="menu">
                      {item.children.map((child, cidx) => (
                        <SmartLink key={`${child.label}-${cidx}`} item={child} className="nav-dd-item" onClick={() => setClickedNavIdx(idx)} />
                      ))}
                    </div>
                  </div>
                )
              }
              return (
                <SmartLink
                  key={`${item.label}-${idx}`}
                  item={item}
                  className={active ? 'active' : undefined}
                  onClick={() => setClickedNavIdx(idx)}
                />
              )
            })}
          </div>
        </nav>
      </header>

      {/* Left-side slide-out navigation drawer (mobile & All menu) */}
      {mobileMenuOpen && (
        <div className="left-drawer-backdrop" onClick={() => setMobileMenuOpen(false)}>
          <aside className="left-drawer" role="dialog" aria-modal="true" aria-label="Site navigation" onClick={(e) => e.stopPropagation()}>
            <div className="left-drawer-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="left-drawer-avatar">👤</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>Hello, {user ? user.name : 'Sign in'}</div>
                  <div style={{ fontSize: '0.75rem', opacity: 0.85, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <UsFlagIcon /> United States · USD
                  </div>
                </div>
              </div>
              <button type="button" className="left-drawer-close" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu">✕</button>
            </div>
            <div className="left-drawer-tabs" role="tablist" aria-label="Mobile menu sections">
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'menu'}
                className={`left-drawer-tab${drawerTab === 'menu' ? ' active' : ''}`}
                onClick={() => setDrawerTab('menu')}
              >
                Menu
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'categories'}
                className={`left-drawer-tab${drawerTab === 'categories' ? ' active' : ''}`}
                onClick={() => setDrawerTab('categories')}
              >
                Categories
              </button>
            </div>
            <div className="left-drawer-body">
              {drawerTab === 'menu' ? (
                <>
                  <div className="left-drawer-sec">
                    <h4>Main Menu</h4>
                    {navLinks.map((item, idx) => (
                      <div key={`m-${item.label}-${idx}`}>
                        <SmartLink item={item} className="left-drawer-link" onClick={() => { setClickedNavIdx(idx); setMobileMenuOpen(false) }} />
                        {Array.isArray(item.children) && item.children.length > 0 && (
                          <div style={{ paddingLeft: 14, borderLeft: '2px solid #e2e8f0', marginLeft: 8, marginBottom: 4 }}>
                            {item.children.map((ch, cidx) => (
                              <SmartLink key={`mc-${ch.label}-${cidx}`} item={ch} className="left-drawer-link" style={{ fontSize: '0.85rem', fontWeight: 500 }} onClick={() => { setClickedNavIdx(idx); setMobileMenuOpen(false) }} />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="left-drawer-sec">
                    <h4>Account &amp; Help</h4>
                    {user ? (
                      <>
                        <Link to="/profile" className="left-drawer-link" onClick={() => setMobileMenuOpen(false)}>My Account &amp; Orders</Link>
                        <Link to="/wishlist" className="left-drawer-link" onClick={() => setMobileMenuOpen(false)}>Wishlist ({wishCount})</Link>
                        {canAccessDashboard && <Link to="/admin" className="left-drawer-link" onClick={() => setMobileMenuOpen(false)}>Dashboard ({user.role})</Link>}
                        <button type="button" className="left-drawer-link" style={{ width: '100%', textAlign: 'left', background: 'none', border: 0 }} onClick={() => { logout(); setMobileMenuOpen(false); nav('/signup') }}>Sign Out</button>
                      </>
                    ) : (
                      <Link to="/signup" className="left-drawer-link" onClick={() => setMobileMenuOpen(false)}>Sign In / Register</Link>
                    )}
                    <Link to="/track-order" className="left-drawer-link" onClick={() => setMobileMenuOpen(false)}>Track Order</Link>
                    <Link to="/contact" className="left-drawer-link" onClick={() => setMobileMenuOpen(false)}>Contact Us</Link>
                  </div>
                </>
              ) : (
                <div className="left-drawer-sec">
                  <h4>All Categories</h4>
                  <Link to="/categories" className="left-drawer-link" style={{ color: '#0046be' }} onClick={() => setMobileMenuOpen(false)}>
                    <span>Browse All Categories</span>
                    <span>→</span>
                  </Link>
                  {(allCategories || []).filter((c) => !c.parentId).map((c) => {
                    const subs = (allCategories || []).filter((s) => s.parentId === c.id)
                    return (
                      <div key={c.slug}>
                        <Link to={`/products?cat=${c.slug}`} className="left-drawer-link" onClick={() => setMobileMenuOpen(false)}>
                          <span>{c.name}</span>
                          <span>›</span>
                        </Link>
                        {subs.length > 0 && (
                          <div style={{ paddingLeft: 14, borderLeft: '2px solid #e2e8f0', marginLeft: 8, marginBottom: 4 }}>
                            {subs.map((s) => (
                              <Link key={s.slug} to={`/products?cat=${s.slug}`} className="left-drawer-link" style={{ fontSize: '0.84rem', fontWeight: 500, color: '#475569' }} onClick={() => setMobileMenuOpen(false)}>
                                <span>{s.name}</span>
                                <span>›</span>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                  {(!allCategories || allCategories.length === 0) && (
                    <p style={{ color: '#64748b', fontSize: '0.86rem', padding: '8px 6px' }}>No categories found.</p>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      <main className="public-main"><Outlet /></main>

      <footer className="public-footer">
        <div className="container">
          <div className="ft-trust">
            {trust.map(([ic, t, s]) => (
              <div key={t}>
                <span className="ft-ic">{ic}</span>
                <div><b>{t}</b><small>{s}</small></div>
              </div>
            ))}
          </div>

          <div className={`container ft-main ft-cols-${footerCols.length}`}>
            <div className="ft-brand">
              <Link to="/" className="logo">
                {siteLogoUrl ? <img src={siteLogoUrl} alt={siteTitle} style={{ maxHeight: 34, display: 'block' }} /> : siteLogo}
              </Link>
              <p>{siteDescription}</p>
            </div>

            {footerCols.map((c) => (
              <div className="ft-col" key={c.location}>
                <h4>{c.title}</h4>
                {c.items.map((item, idx) => (
                  <SmartLink key={`${item.label}-${idx}`} item={item} />
                ))}
              </div>
            ))}
          </div>

          <div className="container ft-bottom">
            <p>{copyright}</p>
            <div className="ft-pay" aria-label="Accepted payments">
              {paymentBadges.map((b) => <i key={b}>{b}</i>)}
            </div>
            <button type="button" className="ft-top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>↑ Back to top</button>
          </div>
        </div>
      </footer>
    </>
  )
}
