import { Link } from 'react-router-dom'
import { sold } from '../utils/format.js'
import Price from './Price.jsx'
import { useCart } from '../context/CartContext.jsx'
import WishlistHeart from './WishlistHeart.jsx'
import { useToast } from '../context/ToastContext.jsx'

const PLACEHOLDER = 'https://picsum.photos/seed/placeholder/400/400'

export default function ShowcaseCard({ p, badge, tone = 'brand' }) {
  const { add } = useCart()
  const { showSuccess } = useToast()
  const displayPrice = p.effectivePrice > 0 ? p.effectivePrice : p.price
  const displayOldPrice = p.categoryDiscountPercent > 0 ? Math.max(p.oldPrice || 0, p.price) : p.oldPrice
  const displayDiscount = p.effectiveDiscount > 0 ? p.effectiveDiscount : p.discount

  return (
    <div className="tcard">
      <Link to={`/p/${p.slug || p.id}`} className="timg">
        <img src={p.image} alt={p.title} loading="lazy" onError={(e) => { e.target.src = PLACEHOLDER }} />
        {badge && <span className={`rank ${tone}`}>{badge}</span>}
        {displayDiscount > 0 && <span className="tdisc">-{displayDiscount}%</span>}
        <WishlistHeart product={p} style={{ position: 'absolute', top: 8, right: 8, fontSize: 18 }} />
      </Link>
      <div className="tbody">
        <Link to={`/p/${p.slug || p.id}`} className="ttitle">{p.title}</Link>
        <div className="tmeta">
          <span className="star">★ {p.rating}</span>
          <span>{sold(p.sold)} sold</span>
        </div>
        <div className="tfoot">
          <Price className="tprice" price={displayPrice} oldPrice={displayOldPrice} />
          <button
            className="tadd"
            aria-label="Add to cart"
            onClick={() => {
              add({
                ...p,
                price: displayPrice,
                colors: p.colors?.length ? p.colors : [{ name: 'Default', hex: '#999' }],
              })
              showSuccess('Added to cart')
            }}
          >+</button>
        </div>
      </div>
    </div>
  )
}
