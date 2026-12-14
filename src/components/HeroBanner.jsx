import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import CategoryList from './CategoryList.jsx'

const slides = [
  { bg: 'linear-gradient(120deg,#ff4d2e,#ff9a3c)', title: 'Tricon Mega Sale', sub: 'Up to 70% off · Free shipping on thousands of items', cta: 'Shop deals', to: '/products?deal=1' },
  { bg: 'linear-gradient(120deg,#1f2a44,#3b5bdb)', title: 'Smart Tech Week', sub: 'Earbuds, watches, chargers & more from US $1.99', cta: 'Explore tech', to: '/products?cat=consumer-electronics' },
  { bg: 'linear-gradient(120deg,#0f766e,#34d399)', title: 'Fresh Fashion Drop', sub: 'New season styles for her and him', cta: 'Shop fashion', to: '/products?cat=womens-clothing' },
]

/** Category sidebar + auto-rotating banner slider. */
export default function HeroBanner({ interval = 4500 }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % slides.length), interval)
    return () => clearInterval(t)
  }, [interval])
  const sl = slides[i]

  return (
    <div className="hero-row">
      <aside className="cat-side"><CategoryList /></aside>
      <div className="banner" style={{ background: sl.bg }}>
        <div className="banner-text">
          <h1>{sl.title}</h1>
          <p>{sl.sub}</p>
          <Link to={sl.to} className="btn-white">{sl.cta}</Link>
        </div>
        <div className="dots">
          {slides.map((_, n) => (
            <button key={n} className={n === i ? 'on' : ''} onClick={() => setI(n)} aria-label={`Slide ${n + 1}`} />
          ))}
        </div>
      </div>
    </div>
  )
}
