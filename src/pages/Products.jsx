import SEO from '../components/SEO.jsx'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getProducts } from '../api/index.js'
import { useAsync, useCategories } from '../hooks.js'
import { useSettings } from '../context/SettingsContext.jsx'
import ShowcaseCard from '../components/ShowcaseCard.jsx'
import CategoryList from '../components/CategoryList.jsx'
import Dropdown from '../components/Dropdown.jsx'
import { CardSkeletons, ErrorBox } from '../components/Status.jsx'

const sortOptions = [
  { value: '', label: 'Best match' },
  { value: 'sold', label: 'Orders' },
  { value: 'low', label: 'Price: low to high' },
  { value: 'high', label: 'Price: high to low' },
  { value: 'new', label: 'Newest' },
]

const PAGE_SIZE = 20

export default function Products() {
  const [sp, setSp] = useSearchParams()
  const [showFilters, setShowFilters] = useState(false) // mobile/tablet only
  const q = sp.get('q') || ''
  const catSlug = sp.get('cat') || ''
  const sort = sp.get('sort') || ''
  const deal = !!sp.get('deal')
  const free = !!sp.get('free')
  const page = Math.max(1, parseInt(sp.get('page') || '1', 10))
  const pageSize = PAGE_SIZE

  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n) }
  // keep search/sort/filters when switching category; reset to page 1
  const catHrefKeep = (slug) => {
    const n = new URLSearchParams(sp)
    slug ? n.set('cat', slug) : n.delete('cat')
    n.set('page', '1')
    const s = n.toString()
    return s ? `/products?${s}` : '/products'
  }
  // Reset to page 1 whenever filters change
  const resetPage = (k, v) => { const n = new URLSearchParams(sp); n.set(k, v); n.set('page', '1'); setSp(n) }

  const { get } = useSettings()
  const siteTitle = get('site.title', 'Tricon')

  // filtering / sorting is done by the API (server side)
  const products = useAsync(() => getProducts({ q, category: catSlug, sort, deal, free, page, pageSize }), [q, catSlug, sort, deal, free, page])
  const { data: categories } = useCategories()
  const catName = categories?.find((c) => c.slug === catSlug)?.name || ''
  const items = products.data?.items
  const total = products.data?.total
  const totalPages = products.data?.totalPages ?? 0
  const currentPage = products.data?.page ?? page

  return (
    <div className="container list-page">
      <SEO title={`Products - ${siteTitle}`} description={`Browse all products at ${siteTitle}. Electronics, fashion, home & more with best prices.`} canonical={`${window.location.origin}/products`} type="website" />
      <aside className={`filters ${showFilters ? 'open' : ''}`}>
        <h4>Categories</h4>
        <CategoryList showAll active={catSlug} getHref={catHrefKeep} />
        <h4>Options</h4>
        <label><input type="checkbox" checked={free} onChange={(e) => resetPage('free', e.target.checked ? '1' : '')} /> Free shipping</label>
        <label><input type="checkbox" checked={deal} onChange={(e) => resetPage('deal', e.target.checked ? '1' : '')} /> SuperDeals (50%+ off)</label>
      </aside>

      <section>
        <div className="sortbar">
          <button type="button" className="filter-toggle" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}>
            ☰ Filters
          </button>
          <span>
            {q ? <>Results for "<b>{q}</b>" · </> : null}
            {total != null && <><b>{total}</b> items {catName && <>in <b>{catName}</b></>} ({currentPage} of {totalPages})</>}
          </span>
          <div className="sort-wrap">
            <span>Sort by:</span>
            <Dropdown value={sort} onChange={(v) => resetPage('sort', v)} options={sortOptions} ariaLabel="Sort products" align="right" className="sort-dd" />
          </div>
        </div>

        {products.error ? (
          <ErrorBox error={products.error} onRetry={products.reload} />
        ) : !items ? (
          <div className="grid4"><CardSkeletons n={8} /></div>
        ) : items.length === 0 ? (
          <div className="empty"><h3>No items found</h3><Link to="/products" className="btn-red">Clear filters</Link></div>
        ) : (
          <>
            <div className={`grid4${products.loading ? ' is-loading' : ''}`}>{items.map((p) => <ShowcaseCard key={p.id} p={p} />)}</div>
            <PaginationControls page={currentPage} totalPages={totalPages} baseParams={{ q, catSlug, sort, deal, free }} setSp={setSp} />
          </>
        )}
      </section>
    </div>
  )
}

function PaginationControls({ page, totalPages, baseParams, setSp }) {
  if (totalPages <= 1) return null

  const goTo = (targetPage) => {
    const n = new URLSearchParams()
    n.set('q', baseParams.q)
    n.set('cat', baseParams.catSlug)
    n.set('sort', baseParams.sort)
    n.set('deal', baseParams.deal ? '1' : '')
    n.set('free', baseParams.free ? '1' : '')
    n.set('page', String(targetPage))
    setSp(n)
  }

  return (
    <nav className="pagination" aria-label="Product pagination">
      <button type="button" onClick={() => goTo(page - 1)} disabled={page <= 1} aria-label="Previous page">‹ Prev</button>
      <span className="pagination-page">Page <b>{page}</b> of <b>{totalPages}</b></span>
      <button type="button" onClick={() => goTo(page + 1)} disabled={page >= totalPages} aria-label="Next page">Next ›</button>
    </nav>
  )
}
