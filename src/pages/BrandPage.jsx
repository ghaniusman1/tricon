import { Link, useParams, useSearchParams } from 'react-router-dom'
import SEO from '../components/SEO.jsx'
import ShowcaseCard from '../components/ShowcaseCard.jsx'
import Dropdown from '../components/Dropdown.jsx'
import { CardSkeletons, ErrorBox } from '../components/Status.jsx'
import { getPublicBrand, getProducts } from '../api/index.js'
import { useAsync } from '../hooks.js'
import { useSettings } from '../context/SettingsContext.jsx'

const sortOptions = [
  { value: '', label: 'Best match' },
  { value: 'sold', label: 'Orders' },
  { value: 'low', label: 'Price: low to high' },
  { value: 'high', label: 'Price: high to low' },
  { value: 'new', label: 'Newest' },
]

export default function BrandPage() {
  const { slug } = useParams()
  const [sp, setSp] = useSearchParams()
  const sort = sp.get('sort') || ''
  const page = Math.max(1, parseInt(sp.get('page') || '1', 10))
  const { get } = useSettings()
  const siteTitle = get('site.title', 'Tricon')

  const brandState = useAsync(() => getPublicBrand(slug), [slug])
  const prodState = useAsync(() => getProducts({ brand: slug, sort, page, pageSize: 20 }), [slug, sort, page])

  const brand = brandState.data
  const items = prodState.data?.items
  const total = prodState.data?.total ?? 0
  const totalPages = prodState.data?.totalPages ?? 0

  const updateParam = (k, v) => {
    const n = new URLSearchParams(sp)
    v ? n.set(k, v) : n.delete(k)
    if (k !== 'page') n.set('page', '1')
    setSp(n)
  }

  if (brandState.error) {
    return (
      <div className="container empty">
        <h2>Brand not found</h2>
        <p style={{ color: '#64748b', marginBottom: 16 }}>This brand is unavailable or does not exist.</p>
        <Link to="/products" className="btn-red">Browse all products</Link>
      </div>
    )
  }

  const seoTitle = brand ? `${brand.name} Products - ${siteTitle}` : `Brand - ${siteTitle}`
  const seoDesc = brand?.description || `Shop ${brand?.name || slug} products at ${siteTitle} with fast US shipping.`
  const canonical = `${window.location.origin}/brand/${slug}`

  return (
    <div className="container" style={{ padding: '24px 0 48px' }}>
      <SEO title={seoTitle} description={seoDesc} canonical={canonical} image={brand?.logoUrl} type="website" />
      {brand && (
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `${brand.name} Products`,
            description: seoDesc,
            url: canonical,
            about: { '@type': 'Brand', name: brand.name, logo: brand.logoUrl || undefined },
          })}
        </script>
      )}

      <div className="crumbs" style={{ marginBottom: 14 }}>
        <Link to="/">Home</Link> › <Link to="/products">Shop</Link> › <span>{brand?.name || slug}</span>
      </div>

      {brand && (
        <div className="admin-card" style={{ padding: 24, marginBottom: 22, display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          {brand.logoUrl ? (
            <img src={brand.logoUrl} alt={brand.name} style={{ width: 72, height: 72, borderRadius: 14, objectFit: 'cover', border: '1px solid #e2e8f0' }} />
          ) : (
            <div style={{ width: 72, height: 72, borderRadius: 14, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem' }}>🏷️</div>
          )}
          <div style={{ flex: 1, minWidth: 220 }}>
            <h1 style={{ margin: '0 0 6px', fontSize: '1.65rem' }}>{brand.name}</h1>
            {brand.description && <p style={{ margin: 0, color: '#475569', lineHeight: 1.5 }}>{brand.description}</p>}
          </div>
          <div style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: 600 }}>{total} product(s)</div>
        </div>
      )}

      <div className="sortbar" style={{ marginBottom: 16 }}>
        <span>Showing <b>{items?.length ?? 0}</b> of <b>{total}</b> products</span>
        <div className="sort-wrap">
          <span>Sort by:</span>
          <Dropdown value={sort} onChange={(v) => updateParam('sort', v)} options={sortOptions} ariaLabel="Sort brand products" align="right" className="sort-dd" />
        </div>
      </div>

      {prodState.error ? (
        <ErrorBox error={prodState.error} onRetry={prodState.reload} />
      ) : !items ? (
        <div className="grid4"><CardSkeletons n={8} /></div>
      ) : items.length === 0 ? (
        <div className="empty">
          <h3>No products found for {brand?.name || 'this brand'}</h3>
          <p style={{ color: '#64748b', marginBottom: 16 }}>Check back soon or explore our full catalog.</p>
          <Link to="/products" className="btn-red">Browse All Products</Link>
        </div>
      ) : (
        <>
          <div className="grid4">{items.map((p) => <ShowcaseCard key={p.id} p={p} />)}</div>
          {totalPages > 1 && (
            <nav className="pagination" aria-label="Brand pagination">
              <button type="button" onClick={() => updateParam('page', String(page - 1))} disabled={page <= 1}>‹ Prev</button>
              <span className="pagination-page">Page <b>{page}</b> of <b>{totalPages}</b></span>
              <button type="button" onClick={() => updateParam('page', String(page + 1))} disabled={page >= totalPages}>Next ›</button>
            </nav>
          )}
        </>
      )}
    </div>
  )
}
