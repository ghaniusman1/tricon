import { Link, useSearchParams } from 'react-router-dom'
import InfoLayout from '../../components/InfoLayout.jsx'
import Accordion from '../../components/Accordion.jsx'
import InfoForm from '../../components/InfoForm.jsx'
import Sections from '../../components/Sections.jsx'
import Steps from '../../components/Steps.jsx'
import { trackOrder, submitSupport } from '../../api/index.js'
import { useSettings } from '../../context/SettingsContext.jsx'
import { money, formatDate, formatDateTime } from '../../utils/format.js'
import { resolveSocialIconClass } from '../../utils/socialIcons.js'
import { CmsBlockList, useCmsPage } from '../CmsPageView.jsx'

const TRACK_STEPS = ['Pending', 'Processing', 'Shipped', 'Delivered']

export const Help = () => {
  const { page, blocks, columns, loading } = useCmsPage('help')
  const { get } = useSettings()
  const freeThreshold = get('shipping.free_threshold', '10')
  const returnDays = get('shipping.return_days', '30')
  if (loading) return <InfoLayout title="Help center" intro=" "><p className="odv-muted">Loading…</p></InfoLayout>
  if (page && blocks.length > 0) {
    return (
      <InfoLayout title={page.title || 'Help center'} intro={page.metaDescription || 'Quick answers to the most common questions.'}>
        <CmsBlockList blocks={blocks} columns={columns} title={page.title} />
        <p className="info-note">Still need help? <Link to="/contact">Contact us</Link></p>
      </InfoLayout>
    )
  }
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

export const TrackOrder = () => {
  const [params] = useSearchParams()
  const initialOrder = params.get('order') || ''
  const initialEmail = params.get('email') || ''
  return (
    <div className="container contact-v2">
      <header className="contact-v2-hero">
        <span className="contact-v2-pill">Live Shipment Tracking</span>
        <h1>Track Your Order</h1>
        <p>Enter your order number and checkout email to view real-time fulfillment progress, carrier details, and delivery updates.</p>
      </header>

      <div className="contact-v2-grid">
        <div className="contact-v2-cards">
          <div className="form-visual-card">
            <div className="form-visual-art" aria-hidden="true">
              <svg viewBox="0 0 240 130" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="14" y="22" width="132" height="82" rx="12" fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="2"/>
                <rect x="28" y="38" width="68" height="10" rx="5" fill="#93C5FD"/>
                <rect x="28" y="56" width="96" height="8" rx="4" fill="#CBD5E1"/>
                <rect x="28" y="72" width="52" height="8" rx="4" fill="#CBD5E1"/>
                <path d="M146 46H190L218 72V104H146V46Z" fill="#DBEAFE" stroke="#60A5FA" strokeWidth="2" strokeLinejoin="round"/>
                <path d="M160 58H186L202 74H160V58Z" fill="#FFFFFF"/>
                <circle cx="60" cy="108" r="14" fill="#1E293B" stroke="#FFFFFF" strokeWidth="3"/>
                <circle cx="184" cy="108" r="14" fill="#1E293B" stroke="#FFFFFF" strokeWidth="3"/>
                <circle cx="204" cy="28" r="16" fill="#10B981"/>
                <path d="M197 28L202 33L212 23" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <h3>Real-Time Package Updates</h3>
            <p>Follow every milestone from order confirmation to carrier dispatch and doorstep delivery.</p>
          </div>
          <div className="contact-v2-card">
            <span className="contact-v2-ico">📦</span>
            <div>
              <h3>Step-by-Step Progress</h3>
              <b>Placed → Processing → Shipped → Delivered</b>
              <small>Automatic updates as your order moves</small>
            </div>
          </div>
          <div className="contact-v2-card">
            <span className="contact-v2-ico">🚚</span>
            <div>
              <h3>Carrier &amp; Tracking #</h3>
              <b>Direct Shipment Details</b>
              <small>View assigned courier and estimated arrival</small>
            </div>
          </div>
        </div>

        <div className="contact-v2-form">
          <h2>Find Your Order</h2>
          <p className="contact-v2-sub">Enter the details from your order confirmation email.</p>
          <InfoForm
            button="Track Order"
            autoSubmit={Boolean(initialOrder && initialEmail)}
            onSubmit={(v) => trackOrder(Number(v.order), v.email)}
            fields={[
              { name: 'order', placeholder: 'Enter your order number', type: 'text', inputMode: 'numeric', defaultValue: initialOrder },
              { name: 'email', placeholder: 'Email used at checkout', type: 'email', defaultValue: initialEmail },
            ]}
            done={(v, order) => {
        if (!order) return null
        const status = order.status || 'Pending'
        const fulfillment = order.fulfillmentStatus || ''
        const isCancelled = status === 'Cancelled' || status === 'Refunded'
        const isDelivered = status === 'Delivered' || fulfillment === 'Delivered'
        let stepIdx = 0
        if (isDelivered) stepIdx = 3
        else if (status === 'Shipped' || fulfillment === 'Shipped' || fulfillment === 'InTransit' || fulfillment === 'OutForDelivery') stepIdx = 2
        else if (status === 'Processing' || fulfillment === 'Processing' || fulfillment === 'ReadyToShip') stepIdx = 1

        const fmtDate = (d) => (d ? formatDate(d) : '')
        const primaryShipment = order.shipments?.[0]
        const trackSteps = [
          {
            key: 'placed',
            label: 'Order Placed',
            icon: 'placed',
            sub: 'Order confirmed',
            date: fmtDate(order.createdAt),
          },
          {
            key: 'processing',
            label: 'Processing',
            icon: 'processing',
            sub: stepIdx >= 1 ? (fulfillment === 'ReadyToShip' ? 'Ready to ship' : 'Packing items') : 'Awaiting pack',
          },
          {
            key: 'shipped',
            label: 'Shipped',
            icon: 'shipped',
            sub: order.carrier ? `Via ${order.carrier}` : (stepIdx >= 2 ? 'In transit' : 'Pending dispatch'),
            date: fmtDate(order.shippedAt || primaryShipment?.shippedAt),
          },
          {
            key: 'delivered',
            label: 'Delivered',
            icon: 'delivered',
            sub: isDelivered ? 'Package delivered' : (primaryShipment?.estimatedDeliveryAt ? `Est. ${fmtDate(primaryShipment.estimatedDeliveryAt)}` : 'Final destination'),
            date: fmtDate(order.deliveredAt),
          },
        ]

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
              <div className="track-summary-card">
                <small>Payment</small>
                <b>
                  {({ cod: 'Cash on Delivery', stripe: 'Card (Stripe)', paypal: 'PayPal' }[String(order.paymentMethod || '').toLowerCase()] || (order.paymentMethod ? String(order.paymentMethod).toUpperCase() : '—'))}
                  {order.paymentStatus ? ` · ${order.paymentStatus}` : ''}
                </b>
              </div>
              {order.trackingNumber && (
                <div className="track-summary-card">
                  <small>Tracking</small>
                  <b>{order.carrier ? `${order.carrier} · ` : ''}{order.trackingNumber}</b>
                </div>
              )}
            </div>
            {isCancelled ? (
              <div className="track-cancelled-banner">
                <strong>Order {status}</strong>
                <span>This order has been {status.toLowerCase()}. Please contact support if you have any questions.</span>
              </div>
            ) : (
              <Steps steps={trackSteps} current={stepIdx} completed={isDelivered} />
            )}
            {order.shipments?.length > 0 && (
              <div style={{ marginTop: 14, display: 'grid', gap: 8 }}>
                {order.shipments.map((s) => (
                  <div key={s.id} style={{ padding: 12, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <b>{s.carrier}</b> ({s.service}) {s.trackingNumber ? `· #${s.trackingNumber}` : ''}
                      <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                        {s.shippedAt ? `Shipped: ${formatDate(s.shippedAt)}` : ''}
                        {s.estimatedDeliveryAt ? ` · Est. Delivery: ${formatDate(s.estimatedDeliveryAt)}` : ''}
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
                        <small>{formatDateTime(ev.createdAt)}</small>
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
        </div>
      </div>

      <p className="info-note contact-help">
        Need assistance with a delivery? <Link to="/contact">Contact support</Link> or <Link to="/dispute">open a dispute</Link>.
      </p>
    </div>
  )
}

export const Returns = () => {
  const { page, blocks, columns, loading } = useCmsPage('returns')
  const { get } = useSettings()
  const returnDays = get('shipping.return_days', '30')
  if (loading) return <InfoLayout title="Returns & refunds" intro=" "><p className="odv-muted">Loading…</p></InfoLayout>
  if (page && blocks.length > 0) {
    return (
      <InfoLayout title={page.title || 'Returns & refunds'} intro={page.metaDescription || `Not happy? Return it within ${returnDays} days.`}>
        <CmsBlockList blocks={blocks} columns={columns} title={page.title} />
      </InfoLayout>
    )
  }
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

export const Dispute = () => {
  const [params] = useSearchParams()
  const initialOrder = params.get('order') || ''
  const { get } = useSettings()
  const returnDays = get('shipping.return_days', '30')
  const DISPUTE_CARDS = [
    ['🛡️', 'Buyer Protection', '100% Money-Back Guarantee', 'Covers items not received, damaged, or not as described'],
    ['⏱️', 'Fast Investigation', 'Within 2 Business Days', 'Our US support team reviews every claim promptly'],
    ['↩️', 'Fair Resolution', `${returnDays}-Day Return Window`, 'Full refund to original payment method or free replacement'],
    ['📦', 'Check Status First', 'Live Order Tracking', 'Verify carrier updates before opening a missing-item claim'],
  ]

  return (
    <div className="container contact-v2">
      <header className="contact-v2-hero">
        <span className="contact-v2-pill">Buyer Protection · Resolution Center</span>
        <h1>Open an Order Dispute</h1>
        <p>Item not received, damaged, or not as described? Submit your claim below and our team will resolve it quickly.</p>
      </header>

      <div className="contact-v2-grid">
        <div className="contact-v2-cards">
          <div className="form-visual-card">
            <div className="form-visual-art" aria-hidden="true">
              <svg viewBox="0 0 240 130" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M120 14L176 34V66C176 96 152 116 120 124C88 116 64 96 64 66V34L120 14Z" fill="#EFF6FF" stroke="#2563EB" strokeWidth="2.5"/>
                <path d="M100 66L114 80L144 50" stroke="#10B981" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
                <rect x="20" y="38" width="34" height="24" rx="6" fill="#DBEAFE"/>
                <rect x="186" y="72" width="36" height="24" rx="6" fill="#DCFCE7"/>
              </svg>
            </div>
            <h3>Protected From Checkout to Delivery</h3>
            <p>Every eligible order is covered by our buyer protection guarantee with fast, fair claim resolution.</p>
          </div>
          {DISPUTE_CARDS.map(([icon, title, main, sub]) => (
            <div className="contact-v2-card" key={title}>
              <span className="contact-v2-ico">{icon}</span>
              <div>
                <h3>{title}</h3>
                <b>{main}</b>
                <small>{sub}</small>
              </div>
            </div>
          ))}
        </div>

        <div className="contact-v2-form">
          <h2>Submit a Dispute Claim</h2>
          <p className="contact-v2-sub">Provide your order number, checkout email, and details about the issue.</p>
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
              { name: 'order', placeholder: 'Enter your order number', type: 'text', inputMode: 'numeric', defaultValue: initialOrder },
              { name: 'email', placeholder: 'Email used at checkout', type: 'email' },
              { name: 'reason', placeholder: 'Select a reason', type: 'select', options: ['Not received', 'Damaged', 'Not as described', 'Wrong item'] },
              { name: 'details', placeholder: 'Describe the problem in detail…', type: 'textarea' },
            ]}
          />
        </div>
      </div>

      <p className="info-note contact-help">
        Want to check delivery progress? <Link to="/track-order">Track your order</Link> or read our <Link to="/returns">Returns &amp; refunds policy</Link>.
      </p>
    </div>
  )
}

export const Contact = () => {
  const { page, blocks } = useCmsPage('contact')
  const { get } = useSettings()
  const siteTitle = get('site.title', 'Tricon')
  const email = get('contact.email', 'support@tricon.com')
  const phone = get('contact.phone', '+1 (800) 123-4567')
  const address = get('contact.address', 'United States')
  const socialAccounts = (() => {
    try {
      const parsed = JSON.parse(get('social.accounts_json', '[]') || '[]')
      if (Array.isArray(parsed)) return parsed.filter((s) => s?.url)
    } catch { /* ignore */ }
    return []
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
        <span className="contact-v2-pill">Customer Support</span>
        <h1>{page?.title || `Get in touch with ${siteTitle}`}</h1>
        <p>{page?.metaDescription || 'Have a question about your order, shipping, or products? Send us a message and our US support team will reply promptly.'}</p>
      </header>
      {page && blocks.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <CmsBlockList blocks={blocks} title={page.title} />
        </div>
      )}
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
                  {socialAccounts.map((s, idx) => (
                    <a key={`${s.name}-${idx}`} href={s.url} target="_blank" rel="noopener noreferrer" className="contact-social-pill" title={s.name}>
                      <i className={resolveSocialIconClass(s)} aria-hidden="true" /> {s.name || 'Social'}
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
