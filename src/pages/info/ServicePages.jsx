import { Link } from 'react-router-dom'
import InfoLayout from '../../components/InfoLayout.jsx'
import Accordion from '../../components/Accordion.jsx'
import InfoForm from '../../components/InfoForm.jsx'
import Sections from '../../components/Sections.jsx'
import { trackOrder, submitSupport } from '../../api/index.js'
import { useSettings } from '../../context/SettingsContext.jsx'
import { money } from '../../utils/format.js'

const TRACK_STEPS = ['Pending', 'Processing', 'Shipped', 'Delivered']

export const Help = () => {
  const { get } = useSettings()
  const freeThreshold = get('shipping.free_threshold', '10')
  const returnDays = get('shipping.return_days', '30')
  const FAQ = [
    ['How do I place an order?', 'Add items to your cart, open the cart and press Checkout. Enter your delivery details and choose a payment method.'],
    ['Which payment methods do you accept?', 'Card payments (Stripe) and Cash on Delivery (COD) in supported areas.'],
    ['How long does delivery take?', `Most orders arrive in 5–12 business days. Free shipping applies to orders over US $${freeThreshold}.`],
    ['Can I change or cancel my order?', 'Yes, as long as it has not shipped. Contact us with your order number as soon as possible.'],
    ['What if my item is damaged or wrong?', `Open a dispute within ${returnDays} days of delivery and we will arrange a refund or replacement.`],
  ]

  return (
    <InfoLayout title="Help center" intro="Quick answers to the most common questions.">
      <Accordion items={FAQ} />
      <p className="info-note">Still need help? <Link to="/contact">Contact us</Link></p>
    </InfoLayout>
  )
}

export const TrackOrder = () => (
  <InfoLayout title="Track your order" intro="Enter your order number and the email used at checkout.">
    <InfoForm
      button="Track Order"
      onSubmit={(v) => trackOrder(Number(v.order), v.email)}
      fields={[
        { name: 'order', placeholder: 'Order number (e.g. 1)', type: 'number' },
        { name: 'email', placeholder: 'Email used at checkout', type: 'email' },
      ]}
      done={(v, order) => {
        if (!order) return null
        const stepIdx = Math.max(0, TRACK_STEPS.indexOf(order.status))
        const isCancelled = order.status === 'Cancelled'
        return (
          <div className="track-order-result">
            <div className="track-order-summary-grid">
              <div className="track-summary-card">
                <small>Order</small>
                <b>#{order.id}</b>
              </div>
              <div className="track-summary-card">
                <small>Order Status</small>
                <b>{order.status}</b>
              </div>
              {order.fulfillmentStatus && (
                <div className="track-summary-card">
                  <small>Fulfillment</small>
                  <b>{order.fulfillmentStatus}</b>
                </div>
              )}
              <div className="track-summary-card">
                <small>Total</small>
                <b>{money(order.total)}</b>
              </div>
              {order.trackingNumber && (
                <div className="track-summary-card">
                  <small>Tracking</small>
                  <b>{order.carrier ? `${order.carrier} · ` : ''}{order.trackingNumber}</b>
                </div>
              )}
            </div>
            {isCancelled ? (
              <p className="err">This order has been cancelled.</p>
            ) : (
              <Steps steps={TRACK_STEPS} current={stepIdx} />
            )}
            {order.shipments?.length > 0 && (
              <div style={{ marginTop: 14, display: 'grid', gap: 8 }}>
                {order.shipments.map((s) => (
                  <div key={s.id} style={{ padding: 12, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <b>{s.carrier}</b> ({s.service}) {s.trackingNumber ? `· #${s.trackingNumber}` : ''}
                      <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                        {s.shippedAt ? `Shipped: ${new Date(s.shippedAt).toLocaleDateString()}` : ''}
                        {s.estimatedDeliveryAt ? ` · Est. Delivery: ${new Date(s.estimatedDeliveryAt).toLocaleDateString()}` : ''}
                      </div>
                    </div>
                    <span className={`status-badge ${s.status === 'Delivered' ? 'delivered' : s.status === 'Exception' ? 'cancelled' : 'pending'}`}>{s.status}</span>
                  </div>
                ))}
              </div>
            )}
            {order.timeline?.length > 0 && (
              <ul className="odv-timeline" style={{ marginTop: 14 }}>
                {order.timeline.map((ev, i) => (
                  <li key={i}>
                    <span className="odv-dot" />
                    <div className="odv-ev-body">
                      <div className="odv-ev-head">
                        <b>{ev.eventType}</b>
                        <small>{new Date(ev.createdAt).toLocaleString()}</small>
                      </div>
                      <p>{ev.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      }}
    />
  </InfoLayout>
)

export const Returns = () => {
  const { get } = useSettings()
  const returnDays = get('shipping.return_days', '30')
  return (
    <InfoLayout title="Returns & refunds" intro={`Not happy? Return it within ${returnDays} days.`}>
      <Sections sections={[
        {
          title: 'Return policy',
          list: [
            `Items can be returned within ${returnDays} days of delivery.`,
            'Products must be unused and in original packaging.',
            'Some items (underwear, perishables, custom orders) are non-returnable.',
          ],
        },
        {
          title: 'How to return',
          ordered: true,
          list: [
            'Contact us with your order number and reason.',
            'We send you a return label or instructions.',
            'Ship the item back and we refund within 5–7 business days of receiving it.',
          ],
        },
      ]} />
      <p className="info-note">Refunds go to your original payment method. Problem with an order? <Link to="/dispute">Open a dispute</Link>.</p>
    </InfoLayout>
  )
}

export const Dispute = () => (
  <InfoLayout title="Open a dispute" intro="Item not received, damaged or not as described? Tell us what happened.">
    <InfoForm
      button="Submit dispute"
      onSubmit={(v) => submitSupport({
        type: 'dispute',
        orderRef: v.order,
        email: v.email,
        reason: v.reason,
        message: v.details,
      })}
      done={(_, res) => (
        <p className="info-ok">
          ✓ Dispute submitted {res?.reference ? `(Ref ${res.reference})` : ''}. Our team will review it and reply by email within 2 business days.
        </p>
      )}
      fields={[
        { name: 'order', placeholder: 'Order number' },
        { name: 'email', placeholder: 'Email', type: 'email' },
        { name: 'reason', placeholder: 'Reason', type: 'select', options: ['Not received', 'Damaged', 'Not as described', 'Wrong item'] },
        { name: 'details', placeholder: 'Describe the problem', type: 'textarea' },
      ]}
    />
  </InfoLayout>
)

export const Contact = () => {
  const { get } = useSettings()
  const siteTitle = get('site.title', 'Tricon')
  const email = get('contact.email', 'support@tricon.com')
  const phone = get('contact.phone', '+1 (800) 123-4567')
  const address = get('contact.address', 'United States')
  const socialAccounts = (() => {
    try {
      const parsed = JSON.parse(get('social.accounts_json', '[]') || '[]')
      if (Array.isArray(parsed) && parsed.length > 0) return parsed.filter((s) => s?.url)
    } catch { /* fallback */ }
    return [
      { name: 'Facebook', icon: 'f', url: get('social.facebook', '') },
      { name: 'Instagram', icon: 'ig', url: get('social.instagram', '') },
      { name: 'X', icon: 'x', url: get('social.x', '') },
      { name: 'YouTube', icon: '▶', url: get('social.youtube', '') },
    ].filter((s) => s.url)
  })()
  const CONTACT_CARDS = [
    ['✉️', 'Email Support', email, 'Average response within 24 hours'],
    ['📞', 'Phone Support', phone, 'Mon–Sat, 9:00 AM – 8:00 PM EST'],
    ['📍', 'US Operations', address, 'Delivering nationwide across the US'],
    ['💬', 'Order Disputes', 'Buyer Protection', 'Fast resolution for damaged or missing items'],
  ]

  return (
    <div className="container contact-v2">
      <header className="contact-v2-hero">
        <span className="contact-v2-pill">24/7 Customer Care</span>
        <h1>Get in touch with {siteTitle}</h1>
        <p>Have a question about your order, shipping, or products? Send us a message and our US support team will reply promptly.</p>
      </header>
      <div className="contact-v2-grid">
        <div className="contact-v2-cards">
          {CONTACT_CARDS.map(([icon, title, main, sub]) => (
            <div className="contact-v2-card" key={title}>
              <span className="contact-v2-ico">{icon}</span>
              <div>
                <h3>{title}</h3>
                <b>{main}</b>
                <small>{sub}</small>
              </div>
            </div>
          ))}
          {socialAccounts.length > 0 && (
            <div className="contact-v2-card">
              <span className="contact-v2-ico">🌐</span>
              <div>
                <h3>Follow Us</h3>
                <div className="contact-social-row">
                  {socialAccounts.map((s) => (
                    <a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer" className="contact-social-pill" title={s.name}>
                      <span>{s.icon || '🔗'}</span> {s.name}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="contact-v2-form">
          <h2>Send us a message</h2>
          <p className="contact-v2-sub">Fill out the form below and we'll get back to you by email.</p>
          <InfoForm
            button="Send message"
            onSubmit={(v) => submitSupport({
              type: 'contact',
              name: v.name,
              email: v.email,
              message: v.message,
            })}
            done={(_, res) => (
              <p className="info-ok">✓ Message sent {res?.reference ? `(Ref ${res.reference})` : ''}. Thank you — we'll be in touch soon.</p>
            )}
            fields={[
              { name: 'name', placeholder: 'Your full name' },
              { name: 'email', placeholder: 'Your email address', type: 'email' },
              { name: 'message', placeholder: 'How can we help you today?', type: 'textarea' },
            ]}
          />
        </div>
      </div>
      <p className="info-note contact-help">Looking for quick answers? Visit the <Link to="/help">Help center</Link> or <Link to="/track-order">Track your order</Link>.</p>
    </div>
  )
}
