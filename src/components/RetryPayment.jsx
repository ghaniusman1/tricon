import { useState } from 'react'
import { createCheckoutSession } from '../api/index.js'

export default function RetryPayment({ order }) {
  const [retrying, setRetrying] = useState(false)
  const [error, setError] = useState('')

  const canRetry = order?.paymentMethod === 'stripe' && order.status === 'Pending' && order.paymentStatus !== 'Paid'
  if (!canRetry) return null

  const retry = async () => {
    setRetrying(true)
    setError('')
    try {
      const session = await createCheckoutSession(order.id)
      if (session?.checkoutUrl) {
        window.location.href = session.checkoutUrl
        return
      }
      throw new Error('Could not start a new payment session.')
    } catch (e) {
      setError(e.message || 'Could not retry payment.')
      setRetrying(false)
    }
  }

  return (
    <div className="retry-block">
      <button type="button" className="btn-red" onClick={retry} disabled={retrying}>
        {retrying ? 'Redirecting to payment…' : 'Retry payment'}
      </button>
      {error && <p className="err">{error}</p>}
    </div>
  )
}