import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useWishlist } from '../context/WishlistContext.jsx'

// Crisp stroke icons (inherit color from CSS)
const icon = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
const SearchIcon = () => (<svg {...icon}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>)
const UserIcon = () => (<svg {...icon}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></svg>)
const CartIcon = () => (<svg {...icon}><path d="M3 4h2.2l2.2 11h10.2l2-8H6.3" /><circle cx="9.5" cy="19.5" r="1.4" /><circle cx="17" cy="19.5" r="1.4" /></svg>)
const LogoutIcon = () => (<svg {...icon}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>)

// Nav links. `active` decides the highlight from the current URL (path + query),
// so "/products?deal=1" and "/products?sort=new" are told apart.
const onProducts = (path) => path === '/products'
const navItems = [
  { to: '/products', label: '☰ All Categories', cls: 'all',
    active: (path, sp) => onProducts(path) && !sp.get('deal') && !sp.get('free') && !['sold', 'new'].includes(sp.get('sort')) },
  { to: '/', label: 'Home', active: (path) => path === '/' },
  { to: '/products?deal=1', label: '🔥 SuperDeals', active: (path, sp) => onProducts(path) && !!sp.get('deal') },
  { to: '/products?sort=sold', label: 'Best Sellers', active: (path, sp) => onProducts(path) && sp.get('sort') === 'sold' },
  { to: '/products?free=1', label: 'Free Shipping', active: (path, sp) => onProducts(path) && !!sp.get('free') },
  { to: '/products?sort=new', label: 'New Arrivals', active: (path, sp) => onProducts(path) && sp.get('sort') === 'new' },
]

export default function Header() {
  const { count } = useCart()
  const { user, logout, isAuthenticated, isAdmin } = useAuth()
  const { count: wishCount } = useWishlist()
  const { pathname, search: qs } = useLocation()
  const sp = new URLSearchParams(qs)
  const [q, setQ] = useState('')
  const nav = useNavigate()

  const search = (e) => {
    e.preventDefault()
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    nav(`/products?${p}`)
  }

  const handleLogout = () => {
    logout()
    nav('/')
  }

  return (
    <header className="header">
      <div className="topbar">
        <div className="container">
          <span>🌍 Ship to: <b>Pakistan</b> · English · USD</span>
          <span>Free shipping on orders over US $10 · 30-day easy returns</span>
        </div>
      </div>
      <div className="container head-main">
        <Link to="/" className="logo">tricon<i>.</i></Link>
        <form className="search" onSubmit={search}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search anything on Tricon..." />
          <button aria-label="Search"><SearchIcon /></button>
        </form>
        <div className="head-actions">
          {isAuthenticated ? (
            <div className="act user-menu">
              <span className="ic"><UserIcon /></span>
              <span className="txt"><small>{isAdmin ? 'Admin' : 'Welcome'}</small><b>{user?.name || user?.email}</b></span>
              <button type="button" className="logout-btn" onClick={handleLogout} aria-label="Sign out"><LogoutIcon /></button>
            </div>
          ) : (
            <Link to="/signup" className="act" aria-label="Sign in or register">
              <span className="ic"><UserIcon /></span>
              <span className="txt"><small>Welcome</small><b>Sign in / Register</b></span>
            </Link>
          )}
          <Link to="/cart" className="act cart" aria-label={`Cart, ${count} items`}>
            <span className="ic"><CartIcon />{count > 0 && <em className="badge">{count}</em>}</span>
            <span className="txt"><small>{count > 0 ? `${count} item${count > 1 ? 's' : ''}` : 'Empty'}</small><b>Cart</b></span>
          </Link>
          {isAuthenticated && (
            <Link to="/wishlist" className="act" aria-label={`Wishlist, ${wishCount} items`}>
              <span className="ic">♥{wishCount > 0 && <em className="badge">{wishCount}</em>}</span>
              <span className="txt"><small>{wishCount > 0 ? `${wishCount} saved` : 'Empty'}</small><b>Wishlist</b></span>
            </Link>
          )}
        </div>
      </div>
      <nav className="catnav" aria-label="Main">
        <div className="container">
          {navItems.map((it) => {
            const on = it.active(pathname, sp)
            return (
              <Link key={it.to} to={it.to} className={`${it.cls || ''} ${on ? 'active' : ''}`.trim()} aria-current={on ? 'page' : undefined}>
                {it.label}
              </Link>
            )
          })}
          {isAdmin && (
            <Link to="/admin" className="admin-link" aria-label="Admin panel">⚙ Admin</Link>
          )}
        </div>
      </nav>
    </header>
  )
}
