import { Link } from 'react-router-dom'
import InfoLayout from '../../components/InfoLayout.jsx'
import InfoForm from '../../components/InfoForm.jsx'
import Sections from '../../components/Sections.jsx'
import StatGrid from '../../components/StatGrid.jsx'
import RowList from '../../components/RowList.jsx'
import { submitSupport } from '../../api/index.js'
import { useSettings } from '../../context/SettingsContext.jsx'
import { CmsBlockList, useCmsPage } from '../CmsPageView.jsx'

export const About = () => {
  const { page, blocks, columns, loading } = useCmsPage('about')
  const { get } = useSettings()
  const siteTitle = get('site.title', 'Tricon')
  const returnDays = get('shipping.return_days', '30')
  if (loading) return <InfoLayout title="About us" intro=" "><p className="odv-muted">Loading…</p></InfoLayout>
  if (page && blocks.length > 0) {
    return (
      <InfoLayout title={page.title || 'About us'} intro={page.metaDescription || 'Smarter shopping, better living.'}>
        <CmsBlockList blocks={blocks} columns={columns} title={page.title} />
      </InfoLayout>
    )
  }
  return (
    <InfoLayout title="About us" intro="Smarter shopping, better living.">
      <p>{siteTitle} brings products, great prices and fast, protected delivery together in one place. We work with trusted sellers and back every order with Buyer Protection.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, margin: '18px 0' }}>
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 18 }}>
          <h3 style={{ margin: '0 0 8px' }}>Our Mission</h3>
          <p style={{ margin: 0, color: '#475569' }}>Deliver quality products across the United States with transparent pricing, fast shipping, and reliable buyer protection.</p>
        </div>
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 18 }}>
          <h3 style={{ margin: '0 0 8px' }}>Our Vision</h3>
          <p style={{ margin: 0, color: '#475569' }}>To be the most trusted online marketplace where everyday shoppers and quality brands thrive together.</p>
        </div>
      </div>
      <StatGrid stats={[['US Wide', 'Shipping'], [`${returnDays} days`, 'Easy returns'], ['Fast', 'US Support']]} />
      <Sections sections={[{ title: 'What we believe', list: ['Fair prices, no surprises.', 'Shopping should be safe and simple.', 'Great service is part of the product.'] }]} />
    </InfoLayout>
  )
}

const JOBS = [
  ['Frontend Engineer', 'Engineering · Remote'],
  ['Customer Support Agent', 'Support · Remote'],
  ['Marketplace Operations', 'Operations · US Remote'],
]

export const Careers = () => {
  const { page, blocks, columns, loading } = useCmsPage('careers')
  if (loading) return <InfoLayout title="Careers" intro=" "><p className="odv-muted">Loading…</p></InfoLayout>
  if (page && blocks.length > 0) {
    return (
      <InfoLayout title={page.title || 'Careers'} intro={page.metaDescription || 'Help us build the future of shopping.'}>
        <CmsBlockList blocks={blocks} columns={columns} title={page.title} />
      </InfoLayout>
    )
  }
  return (
    <InfoLayout title="Careers" intro="Help us build the future of shopping.">
      <RowList rows={JOBS.map(([title, sub]) => ({ title, sub, to: '/contact', action: 'Apply' }))} />
    </InfoLayout>
  )
}

export const Sell = () => {
  const { page, blocks, columns, loading } = useCmsPage('sell')
  const { get } = useSettings()
  const siteTitle = get('site.title', 'Tricon')
  if (loading) return <InfoLayout title={`Sell on ${siteTitle}`} intro=" "><p className="odv-muted">Loading…</p></InfoLayout>
  return (
    <div className="container contact-v2">
      <header className="contact-v2-hero">
        <span className="contact-v2-pill">Partner Marketplace</span>
        <h1>{page?.title || `Sell on ${siteTitle}`}</h1>
        <p>{page?.metaDescription || 'Reach buyers nationwide and grow your brand with our seller tools.'}</p>
      </header>
      {page && blocks.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <CmsBlockList blocks={blocks} columns={columns} title={page.title} />
        </div>
      )}
      <div className="contact-v2-grid">
        <div className="contact-v2-cards">
          <div className="form-visual-card">
            <div className="form-visual-art" aria-hidden="true">
              <svg viewBox="0 0 240 130" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="26" y="20" width="188" height="92" rx="14" fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="2"/>
                <rect x="44" y="76" width="24" height="24" rx="5" fill="#93C5FD"/>
                <rect x="78" y="60" width="24" height="40" rx="5" fill="#60A5FA"/>
                <rect x="112" y="46" width="24" height="54" rx="5" fill="#2563EB"/>
                <rect x="146" y="34" width="24" height="66" rx="5" fill="#10B981"/>
                <path d="M48 60L84 46L118 36L160 24" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 4"/>
              </svg>
            </div>
            <h3>Grow Your Brand Nationwide</h3>
            <p>Access built-in inventory, order fulfillment, and analytics tools designed for modern US sellers.</p>
          </div>
          <div className="contact-v2-card">
            <span className="contact-v2-ico">💳</span>
            <div>
              <h3>Fast Payouts</h3>
              <b>Low Commission Rates</b>
              <small>Transparent fee structure and reliable settlements</small>
            </div>
          </div>
          <div className="contact-v2-card">
            <span className="contact-v2-ico">🛡️</span>
            <div>
              <h3>Trusted Platform</h3>
              <b>Buyer &amp; Seller Protection</b>
              <small>Built-in dispute resolution and verified checkout</small>
            </div>
          </div>
        </div>

        <div className="contact-v2-form">
          <h2>Apply to Become a Seller</h2>
          <p className="contact-v2-sub">Tell us about your business and what products you offer.</p>
          <InfoForm
            button="Apply now"
            onSubmit={(v) => submitSupport({
              type: 'seller_application',
              name: v.business,
              email: v.email,
              reason: 'Seller Application',
              message: v.products,
            })}
            done={(_, res) => (
              <p className="info-ok">✓ Application received {res?.reference ? `(Ref ${res.reference})` : ''}. We'll contact you soon.</p>
            )}
            fields={[
              { name: 'business', placeholder: 'Business or brand name' },
              { name: 'email', placeholder: 'Business email address', type: 'email' },
              { name: 'products', placeholder: 'What products do you sell?', type: 'textarea' },
            ]}
          />
        </div>
      </div>
    </div>
  )
}

export const Privacy = () => {
  const { page, blocks, columns, loading } = useCmsPage('privacy')
  if (loading) return <InfoLayout title="Privacy policy" intro=" "><p className="odv-muted">Loading…</p></InfoLayout>
  if (page && blocks.length > 0) {
    return (
      <InfoLayout title={page.title || 'Privacy policy'} intro={page.metaDescription || ''}>
        <CmsBlockList blocks={blocks} columns={columns} title={page.title} />
      </InfoLayout>
    )
  }
  return (
    <InfoLayout title="Privacy policy" intro="Last updated: December 2026">
      <Sections sections={[
        { title: 'Information we collect', text: 'Account details, delivery addresses, order history and basic usage data.' },
        { title: 'How we use it', text: 'To process orders, provide support, prevent fraud and improve Tricon.' },
        { title: 'Sharing', text: 'We share data only with sellers, couriers and payment providers needed to fulfil your order. We never sell your personal data.' },
        { title: 'Your rights', text: 'You can request access, correction or deletion of your data through the Contact us page.' },
      ]} />
      <p className="info-note"><Link to="/contact">Contact us</Link></p>
    </InfoLayout>
  )
}

export const Terms = () => {
  const { page, blocks, columns, loading } = useCmsPage('terms')
  if (loading) return <InfoLayout title="Terms of use" intro=" "><p className="odv-muted">Loading…</p></InfoLayout>
  if (page && blocks.length > 0) {
    return (
      <InfoLayout title={page.title || 'Terms of use'} intro={page.metaDescription || ''}>
        <CmsBlockList blocks={blocks} columns={columns} title={page.title} />
      </InfoLayout>
    )
  }
  return (
    <InfoLayout title="Terms of use" intro="Last updated: December 2026">
      <Sections sections={[
        { title: 'Using Tricon', text: 'By using this site you agree to these terms and to provide accurate information.' },
        { title: 'Orders & payment', text: 'Prices and availability may change. An order is confirmed once payment is accepted.' },
        { title: 'Returns', text: 'Governed by our returns & refunds policy.' },
        { title: 'Liability', text: 'Tricon is not liable for indirect losses arising from use of the site, to the extent permitted by law.' },
      ]} />
      <p className="info-note"><Link to="/returns">Returns policy</Link></p>
    </InfoLayout>
  )
}
