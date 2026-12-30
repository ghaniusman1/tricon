import { Link } from 'react-router-dom'
import InfoLayout from '../../components/InfoLayout.jsx'
import InfoForm from '../../components/InfoForm.jsx'
import Sections from '../../components/Sections.jsx'
import StatGrid from '../../components/StatGrid.jsx'
import RowList from '../../components/RowList.jsx'
import { submitSupport } from '../../api/index.js'

export const About = () => (
  <InfoLayout title="About us" intro="Smarter shopping, better living.">
    <p>Tricon brings millions of products, great prices and fast, protected delivery together in one place. We work with trusted sellers and back every order with Buyer Protection.</p>
    <StatGrid stats={[['Millions', 'Products'], ['30 days', 'Easy returns'], ['24/7', 'Support']]} />
    <Sections sections={[{ title: 'What we believe', list: ['Fair prices, no surprises.', 'Shopping should be safe and simple.', 'Great service is part of the product.'] }]} />
  </InfoLayout>
)

const JOBS = [
  ['Frontend Engineer', 'Engineering · Remote'],
  ['Customer Support Agent', 'Support · Remote'],
  ['Marketplace Operations', 'Operations · Lahore'],
]

export const Careers = () => (
  <InfoLayout title="Careers" intro="Help us build the future of shopping.">
    <RowList rows={JOBS.map(([title, sub]) => ({ title, sub, to: '/contact', action: 'Apply' }))} />
  </InfoLayout>
)

export const Sell = () => (
  <InfoLayout title="Sell on Tricon" intro="Reach millions of buyers. Apply to become a seller.">
    <Sections sections={[{ title: 'Why sell with us', list: ['Low commission, fast payouts.', 'Tools to manage products and orders.', 'Buyer Protection builds customer trust.'] }]} />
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
        { name: 'business', placeholder: 'Business name' },
        { name: 'email', placeholder: 'Email', type: 'email' },
        { name: 'products', placeholder: 'What do you sell?' },
      ]}
    />
  </InfoLayout>
)

export const Privacy = () => (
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

export const Terms = () => (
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
