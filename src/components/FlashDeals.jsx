import { Link } from 'react-router-dom'
import { getProducts } from '../api/index.js'
import { useAsync, useCountdown } from '../hooks.js'
import Price from './Price.jsx'

// Countdown resets every 8 hours so there's always a live timer without a backend config endpoint.
const DEAL_WINDOW = 8 * 3600
const getSecondsLeft = () => {
  const now = Math.floor(Date.now() / 1000)
  return DEAL_WINDOW - (now % DEAL_WINDOW)
}

export default function FlashDeals({ count = 6 }) {
  const [h, m, s] = useCountdown(getSecondsLeft())
  const { data, error, reload } = useAsync(() => getProducts({ sort: 'discount', pageSize: count }), [count])
  const items = data?.items

  return (
    <section className="flash">
      <div className="flash-head">
        <div className="flash-title">
          <span className="bolt">⚡</span>
          <h2>Flash Deals</h2>
        </div>
        <div className="flash-timer">
          <span>Ends in</span>
          <b>{h}</b><i>:</i><b>{m}</b><i>:</i><b>{s}</b>
        </div>
        <Link to="/products?deal=1" className="flash-more">View all ›</Link>
      </div>
      <div className="flash-row">
        {error && (
          <button type="button" className="flash-more" onClick={reload}>
            Couldn't load deals — retry
          </button>
        )}
        {!items && !error && Array.from({ length: count }, (_, idx) => (
          <div className="fcard fsk" key={idx} aria-hidden />
        ))}
        {items?.map((p) => {
          const pct = Math.min(98, Math.max(20, 38 + ((p.id * 17) % 58)))
          const effPrice = p.effectivePrice > 0 ? p.effectivePrice : p.price
          const effOld = p.categoryDiscountPercent > 0 ? Math.max(p.oldPrice || 0, p.price) : p.oldPrice
          const effDisc = p.effectiveDiscount > 0 ? p.effectiveDiscount : p.discount
          return (
            <Link to={`/p/${p.slug || p.id}`} className="fcard" key={p.id}>
              <div className="fimg">
                <img src={p.image} alt={p.title} loading="lazy" />
                {effDisc > 0 && <span className="fbadge">-{effDisc}%</span>}
              </div>
              <div className="fbody">
                <Price className="fprice" price={effPrice} oldPrice={effOld} />
                <div className="fbar"><i style={{ width: `${pct}%` }} /></div>
                <small>{pct}% claimed</small>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
