import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getProducts } from '../api/index.js'
import { useAsync, useCategories } from '../hooks.js'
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

export default function Products() {
  const [sp, setSp] = useSearchParams()
  const [showFilters, setShowFilters] = useState(false) // mobile/tablet only
  const q = sp.get('q') || ''
  const catSlug = sp.get('cat') || ''
  const sort = sp.get('sort') || ''
  const deal = !!sp.get('deal')
  const free = !!sp.get('free')
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n) }
  // keep search/sort/filters when switching category
  const catHrefKeep = (slug) => {
    const n = new URLSearchParams(sp)
    slug ? n.set('cat', slug) : n.delete('cat')
    const s = n.toString()
    return s ? `/products?${s}` : '/products'
  }

  // filtering / sorting is done by the API (server side later), not in the browser
  const products = useAsync(() => getProducts({ q, category: catSlug, sort, deal, free }), [q, catSlug, sort, deal, free])
  const { data: categories } = useCategories()
  const catName = categories?.find((c) => c.slug === catSlug)?.name || ''
  const items = products.data?.items
  const total = products.data?.total

  return (
    <div className="container list-page">
      <aside className={`filters ${showFilters ? 'open' : ''}`}>
        <h4>Categories</h4>
        <CategoryList showAll active={catSlug} getHref={catHrefKeep} />
        <h4>Options</h4>
        <label><input type="checkbox" checked={free} onChange={(e) => set('free', e.target.checked ? '1' : '')} /> Free shipping</label>
        <label><input type="checkbox" checked={deal} onChange={(e) => set('deal', e.target.checked ? '1' : '')} /> SuperDeals (50%+ off)</label>
      </aside>

      <section>
        <div className="sortbar">
          <button type="button" className="filter-toggle" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}>
            ☰ Filters
          </button>
          <span>
            {q ? <>Results for "<b>{q}</b>" · </> : null}
            {total != null && <><b>{total}</b> items {catName && <>in <b>{catName}</b></>}</>}
          </span>
          <div className="sort-wrap">
            <span>Sort by:</span>
            <Dropdown value={sort} onChange={(v) => set('sort', v)} options={sortOptions} ariaLabel="Sort products" align="right" className="sort-dd" />
          </div>
        </div>

        {products.error ? (
          <ErrorBox error={products.error} onRetry={products.reload} />
        ) : !items ? (
          <div className="grid4"><CardSkeletons n={8} /></div>
        ) : items.length === 0 ? (
          <div className="empty"><h3>No items found</h3><Link to="/products" className="btn-red">Clear filters</Link></div>
        ) : (
          <div className={`grid4${products.loading ? ' is-loading' : ''}`}>{items.map((p) => <ShowcaseCard key={p.id} p={p} />)}</div>
        )}
      </section>
    </div>
  )
}
