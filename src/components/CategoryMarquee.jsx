import { Link } from 'react-router-dom'
import { catHref } from '../utils/format.js'
import { useCategories } from '../hooks.js'

/** Two auto-sliding category rows: first moves left, second moves right. */
export default function CategoryMarquee() {
  const { data: categories } = useCategories()
  if (!categories) return <section className="cat-marquee" aria-hidden><div className="marquee"><div className="cat-sk wide" /></div></section>

  const half = Math.ceil(categories.length / 2)
  const rows = [categories.slice(0, half), categories.slice(half)]
  return (
    <section className="cat-marquee">
      {rows.map((row, r) => (
        <div className="marquee" key={r}>
          <div className={`track ${r === 0 ? 'to-left' : 'to-right'}`}>
            {[...row, ...row, ...row, ...row].map((c, n) => (
              <Link key={n} to={catHref(c.slug)} className="cat-chip">
                <span>{c.icon}</span>{c.name}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}
