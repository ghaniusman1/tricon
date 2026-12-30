import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { SERVICE_LINKS, ABOUT_LINKS } from '../data/infoLinks.js'
import { useSettings } from '../context/SettingsContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'
import { useWishlist } from '../context/WishlistContext.jsx'
import { getMenus } from '../api/index.js'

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
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)
  const [menus, setMenus] = useState([])
  const [clickedNavIdx, setClickedNavIdx] = useState(null)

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
  const newsletterPlaceholder = settings?.['newsletter.placeholder'] || contactEmail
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

  const socials = [
    ['f', 'Facebook', settings?.['social.facebook']],
    ['ig', 'Instagram', settings?.['social.instagram']],
    ['x', 'X', settings?.['social.x']],
    ['▶', 'YouTube', settings?.['social.youtube']],
  ]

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
    nav(`/products?${p.toString()}`)
  }

  if (loading) return null

  return (
    <>
      <header className="public-header">
        <div className="topbar">
          <div className="container">
            <span>🇺🇸 Ship to: <b>United States</b> · English · USD</span>
            <span>{topbarText}</span>
          </div>
        </div>
        <div className="container head-main">
          <Link to="/" className="logo">
            {siteLogoUrl ? <img src={siteLogoUrl} alt={siteTitle} style={{ maxHeight: 38, display: 'block' }} /> : siteLogo}
          </Link>
          <form className="search" onSubmit={handleSearch}>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search anything on ${siteTitle}...`}
            />
            <button type="submit" aria-label="Search">🔍</button>
          </form>
          <div className="head-actions">
            <Link to="/cart" className="act cart" aria-label={`Cart, ${count} items`}>
              <span className="ic">🛒{count > 0 && <em className="badge">{count}</em>}</span>
            </Link>
            {user && (
              <Link to="/wishlist" className="act" aria-label={`Wishlist, ${wishCount} items`}>
                <span className="ic">♥{wishCount > 0 && <em className="badge">{wishCount}</em>}</span>
              </Link>
            )}
            {user ? (
              <>
                <Link to="/profile" className="act txt" aria-label="My account">
                  <small>Welcome</small><b>{user.name}</b>
                </Link>
                {isAdmin && <Link to="/admin" className="act" aria-label="Admin dashboard"><small>Admin</small><b>Dashboard</b></Link>}
                <button type="button" className="act" onClick={() => { logout(); nav('/signup') }} aria-label="Sign out">Sign out</button>
              </>
            ) : (
              <Link to="/signup" className="act" aria-label="Sign in or register">
                <span className="txt"><small>Welcome</small><b>Sign in / Register</b></span>
              </Link>
            )}
          </div>
        </div>
        <nav className="catnav" aria-label="Main">
          <div className="container">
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

              {done ? (
                <p className="ft-thanks">✓ Thanks for subscribing!</p>
              ) : (
                <form className="ft-news" onSubmit={(e) => { e.preventDefault(); setDone(true) }}>
                  <input required type="email" placeholder={newsletterPlaceholder} value={email} onChange={(e) => setEmail(e.target.value)} />
                  <button>Subscribe</button>
                </form>
              )}

              <div className="ft-social">
                {socials.map(([s, n, url]) => (
                  <a key={n} href={url || '#!'} aria-label={n} target="_blank" rel="noopener noreferrer">{s}</a>
                ))}
              </div>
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
