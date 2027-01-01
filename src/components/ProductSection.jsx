import { useRef, useState } from 'react'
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
  const rowRef = useRef(null)
  const [activeDot, setActiveDot] = useState(0)

  const handleScroll = () => {
    const el = rowRef.current
    if (!el || !items || items.length <= 1) return
    const maxScroll = el.scrollWidth - el.clientWidth
    if (maxScroll <= 0) return
    const ratio = Math.min(1, Math.max(0, el.scrollLeft / maxScroll))
    setActiveDot(Math.round(ratio * (items.length - 1)))
  }

  const scrollToSlide = (idx) => {
    const el = rowRef.current
    if (!el) return
    const child = el.children[idx]
    if (child) {
      el.scrollTo({ left: child.offsetLeft - 12, behavior: 'smooth' })
    }
    setActiveDot(idx)
  }

  return (
    <section className="top-sec" id={id}>
      <SectionHead eyebrow={eyebrow} title={title} subtitle={subtitle} tone={tone} />
      {state.error ? (
        <ErrorBox error={state.error} onRetry={state.reload} />
      ) : (
        <>
          <div className="row5" ref={rowRef} onScroll={handleScroll}>
            {!items
              ? <CardSkeletons n={count} />
              : items.map((p, n) => <ShowcaseCard key={p.id} p={p} tone={tone} badge={badge?.(p, n)} />)}
          </div>
          {items && items.length > 1 && (
            <div className="row5-dots" role="tablist" aria-label={`${title || 'Products'} slider pagination`}>
              {items.map((p, i) => (
                <button
                  key={p.id || i}
                  type="button"
                  role="tab"
                  aria-selected={i === activeDot}
                  aria-label={`Slide ${i + 1}`}
                  className={`row5-dot${i === activeDot ? ' active' : ''}`}
                  onClick={() => scrollToSlide(i)}
                />
              ))}
            </div>
          )}
        </>
      )}
      {cta && <div className="center"><Link to={cta.to} className="btn-line">{cta.label}</Link></div>}
    </section>
  )
}
