import { useWishlist } from '../context/WishlistContext.jsx'
import { useCart } from '../context/CartContext.jsx'
import { useNavigate } from 'react-router-dom'

export default function Wishlist() {
  const { items, count, loading, remove } = useWishlist()
  const { add } = useCart()
  const navigate = useNavigate()

  const PLACEHOLDER = 'https://picsum.photos/seed/placeholder/400/400'

  if (loading) return <div className="container empty"><p>Loading wishlist…</p></div>

  if (!items || items.length === 0) {
    return (
      <div className="container empty">
        <h2>Your wishlist is empty</h2>
        <p>Save items you love to view them here.</p>
        <button className="btn" onClick={() => navigate('/products')}>Browse products</button>
      </div>
    )
  }

  return (
    <div className="container" style={{ padding: '24px 16px' }}>
      <h2>My Wishlist ({count})</h2>
      <div className="wishlist-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16, marginTop: 16 }}>
        {items.map((it) => {
          const p = it.product || {}
          return (
            <div key={it.id ?? it.productId} className="wishlist-card" style={{ border: '1px solid #eee', borderRadius: 12, padding: 12, background: '#fff' }}>
              <img src={p.image} alt={p.title} style={{ width: '100%', height: 160, objectFit: 'cover', borderRadius: 8 }} onError={(e) => { e.target.src = PLACEHOLDER }} />
              <h3 style={{ fontSize: 14, margin: '8px 0 4px' }}>{p.title}</h3>
              <div style={{ fontWeight: 700, color: '#ff4d2e' }}>${Number((p.effectivePrice > 0 ? p.effectivePrice : p.price) || 0).toFixed(2)}</div>
              <div style={{ fontSize: 12, color: p.stock > 0 ? '#16a34a' : '#dc2626', margin: '4px 0' }}>
                {p.stock > 0 ? 'In stock' : 'Out of stock'}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button className="btn" style={{ flex: 1 }} disabled={p.stock <= 0} onClick={() => add(p)}>Add to cart</button>
                <button className="btn secondary" onClick={() => remove(it.productId)}>Remove</button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
