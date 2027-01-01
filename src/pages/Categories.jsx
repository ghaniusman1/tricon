import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import SEO from '../components/SEO.jsx'
import { useCategories } from '../hooks.js'
import { useSettings } from '../context/SettingsContext.jsx'
import { catHref } from '../utils/format.js'

export default function Categories() {
  const { data: categories, error, reload } = useCategories()
  const { get } = useSettings()
  const siteTitle = get('site.title', 'Tricon')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all') // all | sale | subs

  const parents = useMemo(() => (categories || []).filter((c) => !c.parentId), [categories])
  const childrenOf = (parentId) => (categories || []).filter((c) => c.parentId === parentId)
  const orphans = useMemo(
    () => (categories || []).filter((c) => c.parentId && !parents.some((p) => p.id === c.parentId)),
    [categories, parents],
  )
  const topList = useMemo(() => [...parents, ...orphans], [parents, orphans])

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase()
    return topList.filter((cat) => {
      const subs = childrenOf(cat.id)
      if (filter === 'sale' && !(cat.discountActive && Number(cat.discountPercent) > 0)) return false
      if (filter === 'subs' && subs.length === 0) return false
      if (!q) return true
      return (
        (cat.name || '').toLowerCase().includes(q) ||
        (cat.description || '').toLowerCase().includes(q) ||
        subs.some((s) => (s.name || '').toLowerCase().includes(q))
      )
    })
  }, [topList, categories, search, filter])

  return (
    <div className="container cat-hub-page">
      <SEO
        title={`Shop by Category - ${siteTitle}`}
        description={`Browse all product categories and subcategories on ${siteTitle}.`}
        canonical={`${window.location.origin}/categories`}
      />

      <div className="cat-hub-hero">
        <div className="cat-hub-hero-copy">
          <nav className="cat-hub-crumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span>/</span>
            <span>Categories</span>
          </nav>
          <h1>Shop by Category</h1>
          <p>Explore curated collections, seasonal deals, and subcategories across our store.</p>
        </div>

        <div className="cat-hub-hero-actions">
          <div className="cat-hub-search">
            <input
              type="search"
              placeholder="Search categories…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search categories"
            />
          </div>
          <div className="cat-hub-filters" role="group" aria-label="Filter categories">
            <button type="button" className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
              All ({topList.length})
            </button>
            <button type="button" className={filter === 'sale' ? 'active' : ''} onClick={() => setFilter('sale')}>
              On Sale
            </button>
            <button type="button" className={filter === 'subs' ? 'active' : ''} onClick={() => setFilter('subs')}>
              With Subcategories
            </button>
          </div>
          <Link to="/products" className="btn-red cat-hub-all-btn">
            View All Products →
          </Link>
        </div>
      </div>

      {error && (
        <div className="cat-hub-state">
          <p style={{ color: '#dc2626', marginBottom: 12 }}>Could not load categories.</p>
          <button type="button" className="btn-red" onClick={reload}>Retry</button>
        </div>
      )}

      {!categories && !error && (
        <div className="cat-hub-grid">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="cat-hub-card cat-hub-skeleton" />
          ))}
        </div>
      )}

      {categories && filteredList.length === 0 && (
        <div className="cat-hub-state">
          <h2>No matching categories</h2>
          <p style={{ color: '#64748b', marginBottom: 16 }}>
            {search || filter !== 'all' ? 'Try clearing your search or filter.' : 'Categories will appear here once added.'}
          </p>
          {(search || filter !== 'all') ? (
            <button type="button" className="btn-red" onClick={() => { setSearch(''); setFilter('all') }}>
              Reset Filters
            </button>
          ) : (
            <Link to="/products" className="btn-red">Browse all products</Link>
          )}
        </div>
      )}

      {categories && filteredList.length > 0 && (
        <div className="cat-hub-grid">
          {filteredList.map((cat) => {
            const subs = childrenOf(cat.id)
            const hasDiscount = cat.discountActive && Number(cat.discountPercent) > 0
            return (
              <article key={cat.id || cat.slug} className="cat-hub-card">
                <Link to={catHref(cat.slug)} className="cat-hub-media">
                  {cat.imageUrl ? (
                    <img src={cat.imageUrl} alt={cat.name} loading="lazy" />
                  ) : (
                    <div className="cat-hub-placeholder">
                      <span>{(cat.name || '?').slice(0, 2).toUpperCase()}</span>
                    </div>
                  )}
                  <div className="cat-hub-badges">
                    {hasDiscount && (
                      <span className="cat-hub-badge sale">{cat.discountPercent}% OFF</span>
                    )}
                    {typeof cat.productCount === 'number' && cat.productCount > 0 && (
                      <span className="cat-hub-badge count">{cat.productCount} {cat.productCount === 1 ? 'item' : 'items'}</span>
                    )}
                  </div>
                </Link>

                <div className="cat-hub-body">
                  <div className="cat-hub-head">
                    <Link to={catHref(cat.slug)} className="cat-hub-title">
                      <h3>{cat.name}</h3>
                    </Link>
                    {subs.length > 0 && (
                      <span className="cat-hub-subcount">{subs.length} {subs.length === 1 ? 'subcategory' : 'subcategories'}</span>
                    )}
                  </div>

                  {cat.description && (
                    <p className="cat-hub-desc">{cat.description}</p>
                  )}

                  {subs.length > 0 && (
                    <div className="cat-hub-subs">
                      {subs.map((sub) => (
                        <Link key={sub.id || sub.slug} to={catHref(sub.slug)} className="cat-hub-chip">
                          {sub.imageUrl && <img src={sub.imageUrl} alt="" aria-hidden="true" />}
                          <span>{sub.name}</span>
                        </Link>
                      ))}
                    </div>
                  )}

                  <div className="cat-hub-footer">
                    <Link to={catHref(cat.slug)} className="cat-hub-cta">
                      Explore {cat.name} →
                    </Link>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
