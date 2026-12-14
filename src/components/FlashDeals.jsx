import { Link } from 'react-router-dom'
import { getProducts } from '../api/index.js'
import { useAsync, useCountdown } from '../hooks.js'
import Price from './Price.jsx'

/** Dark "Flash Deals" strip with countdown and one row of discounted products. */
export default function FlashDeals({ count = 6, seconds = 4 * 3600 + 27 * 60 + 12 }) {
  const [h, m, s] = useCountdown(seconds)
  const { data, error, reload } = useAsync(() => getProducts({ sort: 'discount', limit: count }), [count])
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
        {error && <button type="button" className="flash-more" onClick={reload}>Couldn't load deals — retry</button>}
        {!items && !error && Array.from({ length: count }, (_, i) => <div className="fcard fsk" key={i} aria-hidden />)}
        {items?.map((p) => {
          const claimed = 38 + ((p.id * 17) % 58) // placeholder: the API should send real sold/stock numbers
          return (
            <Link to={`/product/${p.id}`} className="fcard" key={p.id}>
              <div className="fimg">
                <img src={p.image} alt={p.title} loading="lazy" />
                <span className="fbadge">-{p.discount}%</span>
              </div>
              <div className="fbody">
                <Price className="fprice" price={p.price} oldPrice={p.oldPrice} />
                <div className="fbar"><i style={{ width: `${claimed}%` }} /></div>
                <small>{claimed}% claimed</small>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
