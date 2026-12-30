import { useState } from 'react'
import { getCoupons } from '../api/index.js'
import { useAsync } from '../hooks.js'

/**
 * Reusable coupon box.
 *  - subtotal: cart total before discount (used only to grey-out coupons that need a bigger cart)
 *  - applied:  currently applied coupon ({ code, label }) or null
 *  - onApply(code): async — should throw Error(message) when the code is invalid (message is shown here)
 *  - onRemove()
 */
export default function CouponCard({ subtotal, applied, onApply, onRemove }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const { data: coupons } = useAsync(getCoupons, [])
  // Defensive: dedupe by code so React keys stay unique even if the API ever returns dupes
  const uniqueCoupons = (coupons || []).filter((c, i, arr) => arr.findIndex((x) => x.code === c.code) === i)

  const apply = async (value) => {
    setBusy(true); setErr('')
    try {
      await onApply(value)
      setCode('')
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <aside className="coupon-card">
      <h3>🎟 Coupon code</h3>

      {applied ? (
        <div className="coupon-on">
          <div><b>{applied.code}</b><small>{applied.label}</small></div>
          <button type="button" className="btn-link" onClick={onRemove}>Remove</button>
        </div>
      ) : (
        <>
          <form className="coupon-form" onSubmit={(e) => { e.preventDefault(); apply(code) }}>
            <input value={code} onChange={(e) => { setCode(e.target.value); setErr('') }} placeholder="Enter code" aria-label="Coupon code" />
            <button disabled={!code.trim() || busy}>{busy ? '…' : 'Apply'}</button>
          </form>
          {err && <p className="coupon-err">{err}</p>}
          <div className="coupon-list">
            {uniqueCoupons.map((c) => (
              <button type="button" key={c.code} className="coupon-chip" onClick={() => apply(c.code)} disabled={busy || subtotal < c.min}>
                <b>{c.code}</b><small>{c.label}</small>
              </button>
            ))}
          </div>
        </>
      )}
    </aside>
  )
}
