import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getBanners } from '../api/index.js'
import CategoryList from './CategoryList.jsx'

export default function HeroBanner({ interval = 4500, title, tagline }) {
  const [slides, setSlides] = useState([])
  const [i, setI] = useState(0)

  useEffect(() => {
    getBanners().then(setSlides).catch(() => {})
  }, [])

  useEffect(() => {
    if (slides.length < 2) return
    const t = setInterval(() => setI((v) => (v + 1) % slides.length), interval)
    return () => clearInterval(t)
  }, [slides.length, interval])

  const sl = slides[i]

  return (
    <div className="hero-row">
      <aside className="cat-side"><CategoryList /></aside>
      <div className="banner" style={{ background: sl?.background || '#1a1a2e' }}>
        {sl ? (
          <>
            <div className="banner-text">
              <h1>{sl.title}</h1>
              <p>{sl.subtitle}</p>
              <Link to={sl.ctaUrl} className="btn-white">{sl.ctaLabel}</Link>
            </div>
            {slides.length > 1 && (
              <div className="dots">
                {slides.map((_, n) => (
                  <button key={n} className={n === i ? 'on' : ''} onClick={() => setI(n)} aria-label={`Slide ${n + 1}`} />
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="banner-text">
            <h1>{title || 'Tricon'}</h1>
            <p>{tagline || "Smarter shopping, better living."}</p>
            <Link to="/products" className="btn-white">Shop Now</Link>
          </div>
        )}
      </div>
    </div>
  )
}
