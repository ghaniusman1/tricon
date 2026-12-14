import { useState } from 'react'
import { Link } from 'react-router-dom'

const trust = [
  ['🚚', 'Free Shipping', 'On orders over US $10'],
  ['↩', '30-Day Returns', 'Easy, no-hassle refunds'],
  ['🛡', 'Buyer Protection', 'Money-back guarantee'],
  ['💬', '24/7 Support', "We're here to help"],
]

const cols = [
  {
    title: 'Shop',
    links: [
      ['All products', '/products'],
      ['SuperDeals', '/products?deal=1'],
      ['Best sellers', '/products?sort=sold'],
      ['New arrivals', '/products?sort=new'],
      ['Free shipping', '/products?free=1'],
    ],
  },
  {
    title: 'Customer Service',
    links: [['Help center'], ['Track your order'], ['Returns & refunds'], ['Open a dispute'], ['Contact us']],
  },
  {
    title: 'About Tricon',
    links: [['About us'], ['Careers'], ['Sell on Tricon'], ['Privacy policy'], ['Terms of use']],
  },
]

const socials = [
  ['f', 'Facebook'],
  ['ig', 'Instagram'],
  ['x', 'X'],
  ['▶', 'YouTube'],
]

// internal route -> <Link>, otherwise a placeholder link (pages come later)
function FLink({ label, to }) {
  return to ? (
    <Link to={to}>{label}</Link>
  ) : (
    <a href="#!" onClick={(e) => e.preventDefault()}>{label}</a>
  )
}

export default function Footer() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)

  return (
    <footer className="footer">
      <div className="container">
        <div className="ft-trust">
          {trust.map(([ic, t, s]) => (
            <div key={t}>
              <span className="ft-ic">{ic}</span>
              <div><b>{t}</b><small>{s}</small></div>
            </div>
          ))}
        </div>
      </div>

      <div className="container ft-main">
        <div className="ft-brand">
          <Link to="/" className="logo">tricon<i>.</i></Link>
          <p>Smarter shopping, better living. Millions of products, great prices and fast, protected delivery to your door.</p>

          {done ? (
            <p className="ft-thanks">✓ Thanks for subscribing!</p>
          ) : (
            <form className="ft-news" onSubmit={(e) => { e.preventDefault(); setDone(true) }}>
              <input required type="email" placeholder="Your email for deals" value={email} onChange={(e) => setEmail(e.target.value)} />
              <button>Subscribe</button>
            </form>
          )}

          <div className="ft-social">
            {socials.map(([s, n]) => (
              <a key={n} href="#!" aria-label={n} onClick={(e) => e.preventDefault()}>{s}</a>
            ))}
          </div>
        </div>

        {cols.map((c) => (
          <div className="ft-col" key={c.title}>
            <h4>{c.title}</h4>
            {c.links.map(([label, to]) => <FLink key={label} label={label} to={to} />)}
          </div>
        ))}
      </div>

      <div className="container ft-bottom">
        <p>© {new Date().getFullYear()} Tricon. All rights reserved.</p>
        <div className="ft-pay" aria-label="Accepted payments">
          <i>VISA</i><i>MC</i><i>PayPal</i><i>COD</i>
        </div>
        <button type="button" className="ft-top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>↑ Back to top</button>
      </div>
    </footer>
  )
}
