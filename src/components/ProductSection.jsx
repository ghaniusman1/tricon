import { Link } from 'react-router-dom'
import SectionHead from './SectionHead.jsx'
import ShowcaseCard from './ShowcaseCard.jsx'
import { CardSkeletons, ErrorBox } from './Status.jsx'

/**
 * A full product section: heading + row of cards + "view all" button.
 *  - state: result of useAsync(() => getProducts(...)) or useAsync(() => getRelatedProducts(...))
 *           (data is { items } or a plain array)
 *  - badge: (product, index) => string  (e.g. rank "#1" or "NEW")
 *  - cta:   { to, label }
 */
export default function ProductSection({ id, eyebrow, title, subtitle, tone = 'brand', state, count = 5, badge, cta }) {
  const items = Array.isArray(state.data) ? state.data : state.data?.items

  return (
    <section className="top-sec" id={id}>
      <SectionHead eyebrow={eyebrow} title={title} subtitle={subtitle} tone={tone} />
      {state.error ? (
        <ErrorBox error={state.error} onRetry={state.reload} />
      ) : (
        <div className="row5">
          {!items
            ? <CardSkeletons n={count} />
            : items.map((p, n) => <ShowcaseCard key={p.id} p={p} tone={tone} badge={badge?.(p, n)} />)}
        </div>
      )}
      {cta && <div className="center"><Link to={cta.to} className="btn-line">{cta.label}</Link></div>}
    </section>
  )
}
