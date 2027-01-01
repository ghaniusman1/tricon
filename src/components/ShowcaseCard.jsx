import { useState } from 'react'
import { Link } from 'react-router-dom'
import { money, sold } from '../utils/format.js'
import Price from './Price.jsx'
import { useCart } from '../context/CartContext.jsx'
import WishlistHeart from './WishlistHeart.jsx'
import { useToast } from '../context/ToastContext.jsx'

const PLACEHOLDER = 'https://picsum.photos/seed/placeholder/400/400'

export default function ShowcaseCard({ p, badge, tone = 'brand' }) {
  const { add } = useCart()
  const { showSuccess } = useToast()
  const [quickOpen, setQuickOpen] = useState(false)
  const displayPrice = p.effectivePrice > 0 ? p.effectivePrice : p.price
  const displayOldPrice = p.categoryDiscountPercent > 0 ? Math.max(p.oldPrice || 0, p.price) : p.oldPrice
  const displayDiscount = p.effectiveDiscount > 0 ? p.effectiveDiscount : p.discount
  const autoBadge = badge || (p.isHot ? '🔥 HOT' : p.isFeatured ? '⭐ FEATURED' : p.isNew ? '✨ NEW' : '')
  const autoTone = badge ? tone : (p.isNew && !p.isHot && !p.isFeatured ? 'fresh' : tone)

  return (
    <>
    <div className="tcard">
      <Link to={`/p/${p.slug || p.id}`} className="timg">
        <img src={p.image} alt={p.title} loading="lazy" onError={(e) => { e.target.src = PLACEHOLDER }} />
        {autoBadge && <span className={`rank ${autoTone}`}>{autoBadge}</span>}
        {displayDiscount > 0 && <span className="tdisc">-{displayDiscount}%</span>}
        <WishlistHeart product={p} style={{ position: 'absolute', top: 8, right: 8, fontSize: 18 }} />
        <button
          type="button"
          className="qv-trigger"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setQuickOpen(true) }}
        >
          Quick View
        </button>
      </Link>
      <div className="tbody">
        {p.brandName && p.brandSlug && p.brandIsActive !== false && (
          <Link to={`/brand/${p.brandSlug}`} style={{ fontSize: '0.74rem', fontWeight: 700, color: '#2563eb', textDecoration: 'none', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            {p.brandName}
          </Link>
        )}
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

    {quickOpen && (
      <div className="modal-backdrop" onClick={() => setQuickOpen(false)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div className="modal-panel" style={{ maxWidth: 680, width: '100%', position: 'relative' }} role="dialog" aria-modal="true" aria-label={p.title} onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3>Quick View</h3>
            <button type="button" className="modal-close" onClick={() => setQuickOpen(false)} aria-label="Close quick view">✕</button>
          </div>
          <div className="modal-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, alignItems: 'start' }}>
            <img src={p.image} alt={p.title} style={{ width: '100%', aspectRatio: '1/1', objectFit: 'cover', borderRadius: 12, border: '1px solid #e2e8f0' }} />
            <div>
              <h2 style={{ margin: '0 0 8px', fontSize: '1.2rem' }}>{p.title}</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{ color: '#f59e0b', fontWeight: 700 }}>★ {p.rating}</span>
                <span style={{ color: '#64748b', fontSize: '0.84rem' }}>{sold(p.sold)} sold</span>
                <span className={`status-badge ${p.stock > 0 ? 'delivered' : 'cancelled'}`}>{p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}</span>
              </div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginBottom: 12 }}>
                {money(displayPrice)}
                {displayOldPrice > displayPrice && <span style={{ fontSize: '0.92rem', color: '#94a3b8', textDecoration: 'line-through', marginLeft: 8 }}>{money(displayOldPrice)}</span>}
              </div>
              <p style={{ color: '#475569', fontSize: '0.9rem', lineHeight: 1.5, marginBottom: 16 }}>
                {(p.description || '').slice(0, 180)}{(p.description || '').length > 180 ? '…' : ''}
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-red"
                  disabled={p.stock <= 0}
                  onClick={() => {
                    add({ ...p, price: displayPrice, colors: p.colors?.length ? p.colors : [{ name: 'Default', hex: '#999' }] })
                    showSuccess('Added to cart')
                    setQuickOpen(false)
                  }}
                >
                  Add to Cart
                </button>
                <Link to={`/p/${p.slug || p.id}`} className="btn-outline" style={{ textDecoration: 'none' }} onClick={() => setQuickOpen(false)}>
                  View Full Details →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  )
}
