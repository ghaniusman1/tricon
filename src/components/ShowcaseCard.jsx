import { Link } from 'react-router-dom'
import { sold } from '../utils/format.js'
import Price from './Price.jsx'
import { useCart } from '../context/CartContext.jsx'

/**
 * Modern product card used by "Top Selling" and "New Arrivals".
 *  - badge: text on the top-left pill (e.g. "#1" or "NEW")
 *  - tone:  'brand' (orange gradient) | 'fresh' (green gradient)
 */
export default function ShowcaseCard({ p, badge, tone = 'brand' }) {
  const { add } = useCart()
  return (
    <div className="tcard">
      <Link to={`/product/${p.id}`} className="timg">
        <img src={p.image} alt={p.title} loading="lazy" />
        {badge && <span className={`rank ${tone}`}>{badge}</span>}
        <span className="tdisc">-{p.discount}%</span>
      </Link>
      <div className="tbody">
        <Link to={`/product/${p.id}`} className="ttitle">{p.title}</Link>
        <div className="tmeta"><span className="star">★ {p.rating}</span><span>{sold(p.sold)} sold</span></div>
        <div className="tfoot">
          <Price className="tprice" price={p.price} oldPrice={p.oldPrice} />
          <button className="tadd" aria-label="Add to cart" onClick={() => add(p)}>+</button>
        </div>
      </div>
    </div>
  )
}
