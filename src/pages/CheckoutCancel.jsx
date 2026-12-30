import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getOrder } from '../api/index.js'
import RetryPayment from '../components/RetryPayment.jsx'

export default function CheckoutCancel() {
  const [params] = useSearchParams()
  const orderId = Number(params.get('order_id'))
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!Number.isFinite(orderId) || orderId <= 0) {
      setErr('Missing order reference.')
      setLoading(false)
      return
    }
    let active = true
    getOrder(orderId)
      .then((data) => { if (active) setOrder(data) })
      .catch((e) => { if (active) setErr(e.message || 'Could not load your order.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [orderId])

  if (loading) {
    return (
      <div className="container">
        <div className="spinner-box"><div className="spinner" /> Loading order…</div>
      </div>
    )
  }

  if (err || !order) {
    return (
      <div className="container empty">
        <h2>Checkout cancelled</h2>
        {err && <p className="err">{err}</p>}
        <p>You can return to checkout and try again whenever you're ready.</p>
        <Link to="/checkout" className="btn-red">Back to checkout</Link>
      </div>
    )
  }

  const canRetry = order.paymentMethod === 'stripe' && order.status === 'Pending' && order.paymentStatus !== 'Paid'

  return (
    <div className="container">
      <div className="panel panel-warning">
        <h2>Checkout cancelled</h2>
        <p>
          {canRetry
            ? 'You did not complete this payment. Your order is still pending, so you can retry below.'
            : 'This order is no longer eligible for an automatic retry. You can place a new order whenever you’re ready.'}
        </p>
        {canRetry && <RetryPayment order={order} />}
        <Link to="/checkout" className="btn-ghost">Try again</Link>
        <Link to="/profile" className="btn-ghost">View my orders</Link>
      </div>
    </div>
  )
}