import SEO from '../components/SEO.jsx'
import { getProducts } from '../api/index.js'
import { useAsync } from '../hooks.js'
import { useSettings } from '../context/SettingsContext.jsx'
import HeroBanner from '../components/HeroBanner.jsx'
import FlashDeals from '../components/FlashDeals.jsx'
import CategoryMarquee from '../components/CategoryMarquee.jsx'
import ProductSection from '../components/ProductSection.jsx'

export default function Home() {
  const { settings, get } = useSettings()
  const siteTitle = get('site.title', 'Tricon')
  const siteTagline = get('site.tagline', "Smarter shopping, better living.")
  const siteDesc = get('site.description', "Millions of products, great prices and fast, protected delivery to your door.")
  const top = useAsync(() => getProducts({ sort: 'sold', pageSize: 5 }), [])
  const fresh = useAsync(() => getProducts({ sort: 'new', pageSize: 5 }), [])
  const recentItems = (() => {
    try {
      const list = JSON.parse(localStorage.getItem('tricon_recently_viewed') || '[]')
      return Array.isArray(list) ? list.slice(0, 5) : []
    } catch { return [] }
  })()

  return (
    <div className="container home">
      <SEO title={`${siteTitle} - Online Shopping Store`} description={siteDesc} canonical={`${window.location.origin}/`} type="website" />
      <HeroBanner title={siteTitle} tagline={siteTagline} />
      <FlashDeals />
      <CategoryMarquee />

      <ProductSection
        eyebrow="🏆 Best Sellers"
        title={`Top Selling on ${siteTitle}`}
        state={top}
        badge={(_, n) => `#${n + 1}`}
        cta={{ to: '/products?sort=sold', label: 'View all best sellers →' }}
      />

      <ProductSection
        id="new-arrivals"
        eyebrow="✨ Just Landed"
        title="New Arrivals"
        tone="fresh"
        state={fresh}
        badge={() => 'NEW'}
        cta={{ to: '/products?sort=new', label: 'View all new arrivals →' }}
      />

      {recentItems.length > 0 && (
        <ProductSection
          eyebrow="👀 Pick up where you left off"
          title="Recently Viewed"
          state={{ data: { items: recentItems }, loading: false, error: null }}
          cta={{ to: '/products', label: 'Browse more →' }}
        />
      )}
    </div>
  )
}
