import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { trackOrder } from '../api/index.js'
import { money } from '../utils/format.js'

const STAGES = ['Order placed', 'Packed', 'Shipped', 'Out for delivery', 'Delivered']

// tiny inline icons (stroke = currentColor) so they follow the theme colour
const P = {
  placed: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',
  packed: 'M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8',
  shipped: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  out: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  delivered: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6A2 2 0 0 0 22 18L13.7 3.9a2 2 0 0 0-3.4 0z',
  undo: 'M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',
  receipt: 'M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
}
const Icon = ({ d, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
)
const STAGE_ICONS = [P.placed, P.packed, P.shipped, P.out, P.delivered]

// mouse-follow spotlight + 3D tilt: one handler on the page sets CSS vars on the hovered card
const spotlight = (e) => {
  const el = e.target.closest?.('.trk-card, .trk-help-card, .trk-how li')
  if (!el) return
  const r = el.getBoundingClientRect()
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
  el.style.setProperty('--mx', `${x * 100}%`)
  el.style.setProperty('--my', `${y * 100}%`)
  el.style.setProperty('--rx', `${(0.5 - y) * 8}deg`)
  el.style.setProperty('--ry', `${(x - 0.5) * 10}deg`)
}
const resetTilt = (e) => {
  const el = e.target.closest?.('.trk-help-card, .trk-how li')
  if (el && !el.contains(e.relatedTarget)) { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg') }
}

// adds .in to every .trk-reveal once it scrolls into view
function useReveal(ref, deps) {
  useEffect(() => {
    const els = ref.current?.querySelectorAll('.trk-reveal:not(.in)') || []
    if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return }
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target) }
    }), { threshold: 0.15 })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

// counts a number up from 0 (used for the order total)
function CountUp({ value, format }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(value); return }
    let raf, start
    const step = (t) => {
      start ??= t
      const k = Math.min(1, (t - start) / 1100)
      setV(value * (1 - Math.pow(1 - k, 3)))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return format(v)
}

const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
const fmtTime = (iso) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

export default function TrackOrder() {
  const [params] = useSearchParams()
  const [form, setForm] = useState({ order: params.get('order') || '', email: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [order, setOrder] = useState(null)
  const page = useRef(null)
  useReveal(page, [order, busy, error])

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const run = async ({ order: no, email }) => {
    setBusy(true); setError(''); setOrder(null)
    try {
      // keep the skeleton up for a moment so the change feels smooth, not jumpy
      const [res] = await Promise.all([trackOrder(no, email), new Promise((r) => setTimeout(r, 650))])
      setOrder(res)
    } catch (err) {
      setOrder(null); setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const submit = (e) => { e.preventDefault(); run(form) }

  const tryDemo = () => {
    const demo = { order: '482193', email: 'demo@tricon.com' }
    setForm(demo); run(demo)
  }

  return (
    <div className="container trk" ref={page} onPointerMove={spotlight} onPointerOut={resetTilt}>
      <header className="trk-hero">
        <i className="trk-grid-bg" aria-hidden /><i className="trk-blob b1" aria-hidden /><i className="trk-blob b2" aria-hidden />
        <div className="trk-road" aria-hidden><span className="trk-truck"><Icon d={P.shipped} size={22} /></span></div>
        <span className="trk-eyebrow">Order tracking</span>
        <h1>Where's my <span className="trk-grad">order?</span></h1>
        <p>Enter your order number and the email you used at checkout to see live delivery updates.</p>

        <form className="trk-search" onSubmit={submit}>
          <label>
            <span>Order number</span>
            <input name="order" value={form.order} onChange={change} required placeholder="e.g. 482193" inputMode="numeric" autoComplete="off" />
          </label>
          <label>
            <span>Email address</span>
            <input name="email" type="email" value={form.email} onChange={change} required placeholder="you@example.com" autoComplete="email" />
          </label>
          <button className="trk-go" disabled={busy}>
            {busy ? <i className="spinner trk-spin" /> : <Icon d={P.search} size={18} />}
            {busy ? 'Tracking…' : 'Track order'}
          </button>
        </form>
        <p className="trk-hint">
          Your order number is in your confirmation email. <button type="button" onClick={tryDemo}>Try a demo order</button>
        </p>
      </header>

      {error && <div className="trk-error" role="alert"><Icon d={P.alert} /> {error}</div>}

      {busy ? <ResultSkeleton /> : order ? <OrderResult key={order.id} order={order} /> : !error && <Intro />}
    </div>
  )
}

function OrderResult({ order }) {
  const [copied, setCopied] = useState(false)
  const delivered = order.stage === STAGES.length - 1
  const progress = order.stage / (STAGES.length - 1) // 0..1, drives the progress bar

  const copy = () => {
    navigator.clipboard?.writeText(order.trackingNo)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="trk-result" aria-live="polite">
      {/* status + progress */}
      {delivered && <Confetti />}
      <section className="trk-card trk-status trk-glow trk-rise" style={{ '--d': 0 }}>
        <div className="trk-status-top">
          <div>
            <small>Order #{order.id} · placed {fmtDate(order.placedAt)}</small>
            <h2>{order.status}</h2>
            <p className={`trk-eta ${delivered ? 'ok' : ''}`}>
              {delivered ? `Delivered on ${fmtDate(order.eta)} at ${fmtTime(order.eta)}` : `Estimated delivery: ${fmtDate(order.eta)}`}
            </p>
          </div>
          <div className="trk-carrier">
            <small>{order.carrier} tracking number</small>
            <button type="button" onClick={copy} title="Copy tracking number">
              <b>{order.trackingNo}</b> <Icon d={P.copy} size={15} />
            </button>
            {copied && <em className="trk-copied">Copied!</em>}
          </div>
        </div>

        <ol className="trk-steps" style={{ '--p': progress }}>
          {STAGES.map((s, i) => (
            <li key={s} style={{ '--i': i }} className={i < order.stage ? 'done' : i === order.stage ? 'now' : ''}>
              <span className="trk-dot"><Icon d={STAGE_ICONS[i]} size={18} /></span>
              <b>{s}</b>
            </li>
          ))}
        </ol>
      </section>

      <RouteMap order={order} progress={progress} />

      <div className="trk-grid">
        {/* timeline */}
        <section className="trk-card trk-tl-card trk-rise" style={{ '--d': 2 }}>
          <h3>Shipment updates</h3>
          <ul className="trk-timeline">
            {[...order.upcoming].reverse().map((e, i) => (
              <li key={e.title} style={{ '--i': i }} className="next">
                <time>
                  <b>{fmtDate(e.time)}</b>
                  <small>Expected</small>
                </time>
                <div>
                  <b>{e.title}</b>
                  <small>{e.place}</small>
                </div>
              </li>
            ))}
            {order.events.map((e, i) => (
              <li key={e.time} style={{ '--i': i }} className={i === 0 ? 'latest' : ''}>
                <time>
                  <b>{fmtDate(e.time)}</b>
                  <small>{fmtTime(e.time)}</small>
                </time>
                <div>
                  <b>{e.title}</b>
                  <small>{e.place}</small>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* details */}
        <aside className="trk-side trk-rise" style={{ '--d': 3 }}>
          <section className="trk-card">
            <div className="trk-card-head">
              <h3>Items in this order</h3>
              <button type="button" className="trk-mini" onClick={() => window.print()}><Icon d={P.receipt} size={15} /> Invoice</button>
            </div>
            <ul className="trk-items">
              {order.items.map((it) => (
                <li key={it.id}>
                  <Link to={`/product/${it.id}`}><img src={it.image} alt="" loading="lazy" /></Link>
                  <div>
                    <Link to={`/product/${it.id}`}>{it.title}</Link>
                    <small>Qty {it.qty} · {money(it.price)}</small>
                  </div>
                </li>
              ))}
            </ul>
            <dl className="trk-sum">
              <div><dt>Subtotal</dt><dd>{money(order.subtotal)}</dd></div>
              <div><dt>Shipping</dt><dd>{order.shipping ? money(order.shipping) : 'Free'}</dd></div>
              <div className="total"><dt>Total</dt><dd><CountUp value={order.total} format={money} /></dd></div>
            </dl>
          </section>

          <section className="trk-card trk-info">
            <div className="trk-info-cols">
              <div>
                <h4>Delivery address</h4>
                <p>{order.address.name}<br />{order.address.line}<br />{order.address.city}, {order.address.state} {order.address.zip}</p>
              </div>
              <div>
                <h4>Payment</h4>
                <p>{order.payment}</p>
              </div>
            </div>
            <div className="trk-protect">
              <span><Icon d={P.shield} size={20} /></span>
              <div>
                <b>Tricon Buyer Protection</b>
                <small>Full refund if your order doesn't arrive or isn't as described.</small>
              </div>
            </div>
          </section>
        </aside>
      </div>

      <HelpRow />
    </div>
  )
}

function Intro() {
  return (
    <>
      <section className="trk-card trk-how trk-reveal">
        <h3>How tracking works</h3>
        <ol>
          {STAGES.map((s, i) => (
            <li key={s} style={{ '--i': i }}>
              <span className="trk-dot"><Icon d={STAGE_ICONS[i]} size={18} /></span>
              <b>{s}</b>
              <small>{[
                'We have received your order and payment.',
                'Your items are checked and packed at our warehouse.',
                'Your parcel is on its way with our delivery partner.',
                'A local courier is bringing it to your door today.',
                'Your parcel has arrived. Enjoy!',
              ][i]}</small>
            </li>
          ))}
        </ol>
      </section>
      <HelpRow />
    </>
  )
}

function HelpRow() {
  return (
    <div className="trk-help trk-reveal">
      <Link to="/contact" className="trk-help-card">
        <span><Icon d={P.chat} /></span>
        <div><b>Contact support</b><small>Questions about your delivery? We reply within 24 hours.</small></div>
      </Link>
      <Link to="/dispute" className="trk-help-card">
        <span><Icon d={P.alert} /></span>
        <div><b>Report a problem</b><small>Item missing, damaged or not as described.</small></div>
      </Link>
      <Link to="/returns" className="trk-help-card">
        <span><Icon d={P.undo} /></span>
        <div><b>Returns & refunds</b><small>Free returns within 30 days of delivery.</small></div>
      </Link>
    </div>
  )
}

function ResultSkeleton() {
  return (
    <div className="trk-result" aria-busy="true" aria-label="Looking up your order">
      <section className="trk-card trk-skel">
        <i style={{ width: 180, height: 12 }} />
        <i style={{ width: 260, height: 26, marginTop: 10 }} />
        <i style={{ width: 200, height: 14, marginTop: 10 }} />
        <div className="trk-skel-steps">{[0, 1, 2, 3, 4].map((n) => <i key={n} />)}</div>
      </section>
      <div className="trk-grid">
        <section className="trk-card trk-skel">{[0, 1, 2, 3].map((n) => <i key={n} style={{ height: 34, marginTop: n ? 16 : 0 }} />)}</section>
        <section className="trk-card trk-skel">{[0, 1, 2].map((n) => <i key={n} style={{ height: 50, marginTop: n ? 14 : 0 }} />)}</section>
      </div>
    </div>
  )
}
// curved route from the warehouse to the customer; the truck rides along it up to the current progress
const ROUTE = 'M 40 160 C 260 160, 300 50, 520 70 S 820 165, 960 45'
function RouteMap({ order, progress }) {
  const delivered = progress === 1
  return (
    <section className="trk-card trk-route trk-rise" style={{ '--d': 1, '--p': progress }}>
      <div className="trk-route-head">
        <h3>Live route</h3>
        <span className={`trk-live ${delivered ? 'off' : ''}`}><i />{delivered ? 'Completed' : 'Live'}</span>
      </div>
      <div className="trk-route-map">
        <svg viewBox="0 0 1000 200" preserveAspectRatio="xMidYMid meet" aria-hidden>
          <defs>
            <linearGradient id="trkRouteGrad" x1="0" x2="1"><stop offset="0" stopColor="#0046BE" /><stop offset="1" stopColor="#4f8dff" /></linearGradient>
          </defs>
          <path d={ROUTE} className="trk-route-base" />
          <path d={ROUTE} className="trk-route-done" pathLength="1" />
          <circle cx="40" cy="160" r="8" className="trk-pin from" />
          <circle cx="960" cy="45" r="8" className={`trk-pin to ${delivered ? 'reached' : ''}`} />
          {/* SMIL motion scales with the SVG, so the truck stays on the line at any width */}
          <g className="trk-rider">
            <circle r="20" className="trk-rider-halo" />
            <circle r="15" className="trk-rider-bg" />
            <g transform="translate(-9 -9) scale(.75)"><path d={P.shipped} /></g>
            <animateMotion dur="2.6s" begin="0s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".2 .8 .2 1" keyPoints={`0;${progress}`} path={ROUTE} />
          </g>
        </svg>
      </div>
      <div className="trk-route-foot">
        <div><small>From</small><b>Tricon warehouse</b></div>
        <div className="mid"><small>Carrier</small><b>{order.carrier}</b></div>
        <div className="end"><small>To</small><b>{order.address.city}, {order.address.state}</b></div>
      </div>
    </section>
  )
}

const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
  x: (i * 53) % 100, d: (i % 6) * 0.12, r: (i * 47) % 360, c: ['#0046BE', '#4f8dff', '#22c55e', '#facc15', '#f472b6', '#7c5cff'][i % 6],
}))
function Confetti() {
  return (
    <div className="trk-confetti" aria-hidden>
      {CONFETTI.map((p, i) => <i key={i} style={{ '--x': `${p.x}%`, '--d': `${p.d}s`, '--r': `${p.r}deg`, '--c': p.c }} />)}
    </div>
  )
}