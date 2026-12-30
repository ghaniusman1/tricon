import { Link } from 'react-router-dom'
import { useCategories } from '../hooks.js'
import { catHref } from '../utils/format.js'

export default function Categories() {
  const { data: categories, error, reload } = useCategories()

  const parents = (categories || []).filter((c) => !c.parentId)
  const childrenOf = (parentId) => (categories || []).filter((c) => c.parentId === parentId)
  const orphans = (categories || []).filter((c) => c.parentId && !parents.some((p) => p.id === c.parentId))
  const topList = [...parents, ...orphans]

  return (
    <div className="container" style={{ padding: '28px 0 48px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>Shop by Category</h1>
          <p style={{ margin: '6px 0 0', color: '#64748b' }}>Choose a category to explore matching products and deals.</p>
        </div>
        <Link to="/products" className="btn-red" style={{ textDecoration: 'none' }}>View All Products →</Link>
      </div>

      {error && (
        <div className="admin-card" style={{ padding: 24, textAlign: 'center' }}>
          <p style={{ color: '#dc2626', marginBottom: 12 }}>Could not load categories.</p>
          <button type="button" className="btn-red" onClick={reload}>Retry</button>
        </div>
      )}

      {!categories && !error && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="admin-card" style={{ height: 140, opacity: 0.5 }} />
          ))}
        </div>
      )}

      {categories && topList.length === 0 && (
        <div className="empty">
          <h2>No categories available</h2>
          <Link to="/products" className="btn-red">Browse all products</Link>
        </div>
      )}

      {categories && topList.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 18 }}>
          {topList.map((cat) => {
            const subs = childrenOf(cat.id)
            return (
              <div
                key={cat.id || cat.slug}
                className="admin-card"
                style={{
                  padding: 20,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 14,
                  transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <Link
                      to={catHref(cat.slug)}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: '#0f172a' }}
                    >
                      <span
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 12,
                          background: '#eff6ff',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.35rem',
                          overflow: 'hidden',
                          flexShrink: 0,
                        }}
                      >
                        {cat.imageUrl ? (
                          <img src={cat.imageUrl} alt={cat.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                        ) : (
                          cat.icon || '📦'
                        )}
                      </span>
                      <div>
                        <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 700 }}>{cat.name}</h3>
                        {subs.length > 0 && (
                          <small style={{ color: '#64748b' }}>{subs.length} subcategories</small>
                        )}
                      </div>
                    </Link>
                    {cat.discountActive && Number(cat.discountPercent) > 0 && (
                      <span className="status-badge delivered">{cat.discountPercent}% OFF</span>
                    )}
                  </div>

                  {cat.description && (
                    <p style={{ margin: '10px 0 0', fontSize: '0.86rem', color: '#475569', lineHeight: 1.45 }}>
                      {cat.description}
                    </p>
                  )}

                  {subs.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
                      {subs.map((sub) => (
                        <Link
                          key={sub.id || sub.slug}
                          to={catHref(sub.slug)}
                          style={{
                            fontSize: '0.78rem',
                            padding: '4px 10px',
                            borderRadius: 99,
                            background: '#f1f5f9',
                            color: '#334155',
                            textDecoration: 'none',
                            fontWeight: 600,
                          }}
                        >
                          {sub.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <Link
                  to={catHref(cat.slug)}
                  style={{
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    color: '#0046BE',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  Browse {cat.name} →
                </Link>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
