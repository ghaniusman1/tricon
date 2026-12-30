import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { getMyOrders, getOrder } from '../api/index.js'
import { money } from '../utils/format.js'

export default function Profile() {
  const { user, logout, isAuthenticated } = useAuth()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!isAuthenticated) return
    getMyOrders()
      .then((list) => { setOrders(list || []); setLoading(false) })
      .catch((e) => { setErr(e.message); setLoading(false) })
  }, [isAuthenticated])

  if (!isAuthenticated) return null

  const statusColor = (s) => {
    switch (s) {
      case 'Delivered': return 'green'
      case 'Shipped':   return 'blue'
      case 'Processing': return 'orange'
      case 'Cancelled':  return 'red'
      default: return 'gray'
    }
  }

  return (
    <div className="container">
      <div className="profile-wrap">
        <aside className="profile-side">
          <div className="profile-card">
            <div className="avatar">{user?.name?.[0] || user?.email?.[0]}</div>
            <h3>{user?.name}</h3>
            <p>{user?.email}</p>
            <span className={`badge ${user?.role === 'Admin' ? 'admin' : 'customer'}`}>
              {user?.role}
            </span>
          </div>
          <nav className="profile-nav">
            <Link to="/profile" className="active">Orders</Link>
            <button type="button" className="logout-btn" onClick={() => { logout(); }} aria-label="Sign out">
              Sign out
            </button>
          </nav>
        </aside>

        <main className="profile-main">
          <h1>My Orders</h1>
          {loading && <p>Loading orders…</p>}
          {err && <p className="err">{err}</p>}
          {!loading && orders.length === 0 && (
            <div className="empty-state">
              <p>You haven't placed any orders yet.</p>
              <Link to="/products" className="btn-red">Start shopping</Link>
            </div>
          )}
          {!loading && orders.length > 0 && (
            <table className="orders-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Items</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td><Link to={`/profile/order/${o.id}`}>#{o.id}</Link></td>
                    <td>{new Date(o.createdAt).toLocaleDateString()}</td>
                    <td><span className={`status ${statusColor(o.status)}`}>{o.status}</span></td>
                    <td>{money(o.total)}</td>
                    <td>{o.items?.length || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </main>
      </div>
    </div>
  )
}

export function ProfileOrder() {
  const { user } = useAuth()
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!id) { setLoading(false); return }
    getOrder(Number(id))
      .then((data) => {
        // Ownership is enforced by the API (403 for other users); the client-side
        // email check was removed so admins and legitimately shared orders still load.
        setOrder(data)
      })
      .catch((e) => {
        setErr(e.message || 'Failed to load order')
      })
      .finally(() => setLoading(false))
  }, [id, user])

  if (loading) return <div className="container"><p>Loading order…</p></div>
  if (err) return (
    <div className="container empty">
      <p className="err">{err}</p>
      <Link to="/profile" className="btn-red">Back to orders</Link>
    </div>
  )
  if (!order) return (
    <div className="container empty">
      <h2>Order not found</h2>
      <Link to="/profile" className="btn-red">Back to orders</Link>
    </div>
  )

  return (
    <div className="container">
      <div className="profile-wrap">
        <aside className="profile-side">
          <div className="profile-card">
            <div className="avatar">{user?.name?.[0] || user?.email?.[0]}</div>
            <h3>{user?.name}</h3>
            <p>{user?.email}</p>
            <span className={`badge ${user?.role === 'Admin' ? 'admin' : 'customer'}`}>
              {user?.role}
            </span>
          </div>
          <nav className="profile-nav">
            <Link to="/profile" className="active">Orders</Link>
            <button type="button" className="logout-btn" onClick={() => { logout(); }} aria-label="Sign out">
              Sign out
            </button>
          </nav>
        </aside>

        <main className="profile-main">
          <div className="order-detail-header">
            <button type="button" className="btn-link back-btn" onClick={() => { window.history.back() }}>
              ← Back to orders
            </button>
            <h1>Order #{order.id}</h1>
            <span className={`badge status-${(order.status || '').toLowerCase()}`}>{order.status}</span>
          </div>

          <div className="order-detail-grid">
            <section className="order-detail-card">
              <h3>Order Summary</h3>
              <div className="order-row"><span>Order number</span><span>#{order.id}</span></div>
              <div className="order-row"><span>Date</span><span>{new Date(order.createdAt).toLocaleDateString()}</span></div>
              <div className="order-row"><span>Status</span><span className={`badge status-${(order.status || '').toLowerCase()}`}>{order.status}</span></div>
              <div className="order-row"><span>Payment method</span><span>{order.paymentMethod || 'N/A'}</span></div>
              <div className="order-row"><span>Payment status</span><span>{order.paymentStatus || 'Pending'}</span></div>
              {order.paidAt && <div className="order-row"><span>Paid at</span><span>{new Date(order.paidAt).toLocaleString()}</span></div>}
              <div className="order-row"><span>Subtotal</span><span>{money(order.subtotal ?? 0)}</span></div>
              {(order.discount ?? 0) > 0 && (
                <div className="order-row">
                  <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
                  <span className="green">-{money(order.discount)}</span>
                </div>
              )}
              <div className="order-row"><span>Shipping</span><span>{order.shippingCost === 0 ? 'Free' : money(order.shippingCost)}</span></div>
              {order.couponCode && <div className="order-row"><span>Coupon</span><span>{order.couponCode}</span></div>}
              <div className="order-row total"><span>Total</span><b>{money(order.total)}</b></div>
            </section>

            <section className="order-detail-card">
              <h3>Shipping Address</h3>
              <p>{order.customerName}</p>
              <p>{order.customerEmail}</p>
              <p>{order.shippingAddress || 'No address provided'}</p>
            </section>

            <section className="order-detail-card">
              <h3>Items ({order.items?.length || 0})</h3>
              <table className="orders-table">
                <thead>
                  <tr><th>Product</th><th>Size</th><th>Color</th><th>Qty</th><th>Unit price</th><th>Subtotal</th></tr>
                </thead>
                <tbody>
                  {(order.items || []).map((item, idx) => (
                    <tr key={`${item.productId}-${item.size}-${item.color}-${idx}`}>
                      <td>
                        <span className="oi-line">
                          {item.imageUrl && <img className="oi-thumb" src={item.imageUrl} alt="" />}
                          {item.title || 'Product #' + item.productId}
                        </span>
                      </td>
                      <td>{item.size || '-'}</td>
                      <td>{item.color || '-'}</td>
                      <td>{item.qty}</td>
                      <td>{money(item.unitPrice || 0)}</td>
                      <td>{money(item.subtotal ?? (item.unitPrice || 0) * item.qty)}</td>
                    </tr>
                  ))}
                  {order.items?.length === 0 && <tr><td colSpan={6} className="admin-empty">No items</td></tr>}
                </tbody>
              </table>
            </section>
          </div>
        </main>
      </div>
    </div>
  )
}
