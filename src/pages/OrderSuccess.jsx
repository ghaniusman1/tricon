import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { getOrder } from '../api/index.js'
import { useAuth } from '../context/AuthContext.jsx'
import OrderConfirmation from '../components/OrderConfirmation.jsx'
import RetryPayment from '../components/RetryPayment.jsx'

export default function OrderSuccess() {
  const [params] = useSearchParams()
  const location = useLocation()
  const { isAuthenticated } = useAuth()
  const orderId = Number(params.get('order_id'))
  const guestOrder = location.state?.guestOrder
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!Number.isFinite(orderId) || orderId <= 0) {
      setErr('Missing a valid order reference. Please open your order from order history.')
      setLoading(false)
      return
    }
    if (!isAuthenticated && guestOrder && Number(guestOrder.id) === orderId) {
      setOrder(guestOrder)
      setLoading(false)
      return
    }
    let active = true
    // The order is re-fetched from the authenticated API when signed in.
    getOrder(orderId)
      .then((data) => { if (active) setOrder(data) })
      .catch((e) => {
        if (active) {
          if (guestOrder && Number(guestOrder.id) === orderId) setOrder(guestOrder)
          else setErr(e.message || 'Could not load your order.')
        }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [orderId, isAuthenticated])

  if (loading) {
    return (
      <div className="container">
        <div className="spinner-box"><div className="spinner" /> Loading your order…</div>
      </div>
    )
  }

  if (err) {
    return (
      <div className="container empty">
        <h2>Order not available</h2>
        <p className="err">{err}</p>
        <Link to={isAuthenticated ? '/profile' : '/products'} className="btn-red">
          {isAuthenticated ? 'Go to my orders' : 'Continue shopping'}
        </Link>
      </div>
    )
  }

  if (!order) return null

  const stripePending = order.paymentMethod === 'stripe' && order.paymentStatus !== 'Paid'
  const canRetry = order.paymentMethod === 'stripe' && order.status === 'Pending' && order.paymentStatus !== 'Paid'

  if (stripePending) {
    return (
      <div className="container">
        <div className="panel panel-warning">
          <h2>Payment not completed</h2>
          <p>
            {order.status === 'Cancelled' || order.paymentStatus === 'Failed'
              ? 'Your payment was not completed and this order has been cancelled.'
              : 'Your payment is still pending. You can retry payment below.'}
          </p>
          {canRetry ? <RetryPayment order={order} /> : (
            <p>This order is no longer eligible for an automatic retry. Please choose another payment method or contact support.</p>
          )}
          <Link to="/profile" className="btn-ghost">View my orders</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container order-page">
      <div className="order-confirm-wrap">
        <OrderConfirmation order={order} />
        <div className="order-page-actions">
          {isAuthenticated ? (
            <Link to="/profile" className="btn-ghost">View order in history</Link>
          ) : (
            <Link to="/signup" className="btn-ghost">Create an account to track orders</Link>
          )}
          <Link to="/products" className="btn-red">Continue shopping</Link>
        </div>
      </div>
    </div>
  )
}
