import { Link } from 'react-router-dom'
import { catHref } from '../utils/format.js'
import { useCategories } from '../hooks.js'

/**
 * Reusable category list (icon + name + arrow).
 * Used on the Home sidebar and the Products filter.
 *  - active:    slug of the selected category ('' = All)
 *  - showAll:   show the "All categories" row at the top
 *  - getHref:   (slug) => url, lets the parent keep other query params
 */
export default function CategoryList({ active = '', showAll = false, getHref = catHref }) {
  const { data: categories, error, reload } = useCategories()

  return (
    <nav className="catlist" aria-label="Categories">
      {showAll && (
        <Link to={getHref('')} className={!active ? 'on' : ''}>
          <span className="ci">🛍️</span>All categories<em>›</em>
        </Link>
      )}
      {error && <button type="button" className="btn-link" onClick={reload}>Couldn't load categories — retry</button>}
      {!categories && !error && Array.from({ length: 6 }, (_, i) => <span key={i} className="cat-sk" aria-hidden />)}
      {categories?.map((c) => (
        <Link key={c.slug} to={getHref(c.slug)} className={active === c.slug ? 'on' : ''}>
          <span className="ci">
            {c.imageUrl ? (
              <img src={c.imageUrl} alt="" style={{ width: 20, height: 20, borderRadius: 4, objectFit: 'cover', display: 'block' }} />
            ) : (
              c.icon
            )}
          </span>
          {c.name}<em>›</em>
        </Link>
      ))}
    </nav>
  )
}
