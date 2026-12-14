import { getProducts } from '../api/index.js'
import { useAsync } from '../hooks.js'
import HeroBanner from '../components/HeroBanner.jsx'
import FlashDeals from '../components/FlashDeals.jsx'
import CategoryMarquee from '../components/CategoryMarquee.jsx'
import ProductSection from '../components/ProductSection.jsx'

export default function Home() {
  const top = useAsync(() => getProducts({ sort: 'sold', limit: 5 }), [])
  const fresh = useAsync(() => getProducts({ sort: 'new', limit: 5 }), [])

  return (
    <div className="container home">
      <HeroBanner />
      <FlashDeals />
      <CategoryMarquee />

      <ProductSection
        eyebrow="🏆 Best Sellers"
        title="Top Selling on Tricon"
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
    </div>
  )
}
