import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getProduct, getRelatedProducts } from '../api/index.js'
import { useAsync } from '../hooks.js'
import { catHref, money, sold } from '../utils/format.js'
import { useCart } from '../context/CartContext.jsx'
import ProductSection from '../components/ProductSection.jsx'
import QtyStepper from '../components/QtyStepper.jsx'
import { ProductSkeleton, ErrorBox } from '../components/Status.jsx'

const reviewsData = [
  ['A***n', 5, 'Excellent quality, exactly as described. Fast delivery too!'],
  ['M***d', 5, 'Very good product for this price. Packaging was great.'],
  ['S***a', 4, 'Good value. Color slightly different from the photo but I like it.'],
  ['K***m', 5, 'Fast shipping, seller was helpful. Will buy again from Tricon.'],
]

export default function ProductDetail() {
  const { id } = useParams()
  const product = useAsync(() => getProduct(id), [id])
  const relatedState = useAsync(() => getRelatedProducts(id, 5), [id])
  const p = product.data
  const { add, room } = useCart()
  const nav = useNavigate()
  const [img, setImg] = useState(0)
  const [color, setColor] = useState(null)
  const [size, setSize] = useState(null)
  const [qty, setQty] = useState(1)
  const [tab, setTab] = useState('desc')
  const [msg, setMsg] = useState('')
  const [showStock, setShowStock] = useState(false)

  useEffect(() => { setImg(0); setColor(null); setSize(null); setQty(1); setTab('desc'); setShowStock(false) }, [id])

  // (all hooks are above; the early returns below are safe)
  if (product.error) return <div className="container"><ErrorBox error={product.error} onRetry={product.reload} /></div>
  if (product.loading && String(p?.id) !== id) return <ProductSkeleton />
  if (!p) return <div className="container empty"><h2>Product not found</h2><Link to="/products" className="btn-red">Back to shop</Link></div>

  const c = color || p.colors[0].name
  // thumbnails and color swatches share the same image list, so keep them in sync
  const pickThumb = (i) => {
    setImg(i)
    const col = p.colors[i]
    if (col) setColor(col.name)
  }
  const sz = p.sizes ? size : '-'
  const needSize = p.sizes && !size
  const deliver = new Date(Date.now() + 12 * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

  // Customer can never order more than the stock (counting what is already in their cart)
  const available = room(p.id, p.stock)
  const maxQty = Math.max(1, available)
  const qtyNow = Math.min(qty, maxQty)
  const lowStock = p.stock <= 5

  const addNow = (go) => {
    if (needSize) return setMsg('Please select a size')
    if (available <= 0) return setMsg(`You already have all ${p.stock} available pieces in your cart`)
    const added = add(p, { size: sz, color: c, qty: qtyNow })
    setQty(1)
    setMsg(added < qtyNow ? `Only ${p.stock} in stock — added ${added}` : '')
    if (go) nav('/checkout')
  }

  return (
    <div className="container pdp-page">
      <div className="crumbs"><Link to="/">Home</Link> › <Link to={catHref(p.categorySlug)}>{p.category}</Link> › <span>{p.title.slice(0, 40)}…</span></div>

      <div className="pdp">
        <div className="gallery">
          <div className="thumbs">
            {p.images.map((src, i) => (
              <img key={src} src={src} alt="" className={i === img ? 'on' : ''} onMouseEnter={() => setImg(i)} onClick={() => pickThumb(i)} />
            ))}
          </div>
          <img className="main" src={p.images[img]} alt={p.title} />
        </div>

        <div className="pdp-info">
          <h1>{p.title}</h1>
          <div className="meta-row">
            <span className="star">★ {p.rating}</span>
            <a href="#reviews" onClick={() => setTab('reviews')}>{p.reviews.toLocaleString()} reviews</a>
            <span>{sold(p.sold)} sold</span>
          </div>

          <div className="price-box">
            <div className="now">{money(p.price)}</div>
            <s>{money(p.oldPrice)}</s>
            <span className="off">-{p.discount}%</span>
            <div className="coupon">🎟 Extra US $1.00 off over US $10.00 · Tricon coupon</div>
          </div>

          <div className="opt">
            <p>Color: <b>{c}</b></p>
            <div className="swatch-row">
              {p.colors.map((x, i) => (
                <button key={x.name} className={x.name === c ? 'on' : ''} onClick={() => { setColor(x.name); setImg(i % p.images.length) }} title={x.name}>
                  <img src={p.images[i % p.images.length]} alt={x.name} />
                </button>
              ))}
            </div>
          </div>

          {p.sizes && (
            <div className="opt">
              <p>Size: <b>{size || 'Select'}</b></p>
              <div className="size-row">
                {p.sizes.map((x) => <button key={x} className={x === size ? 'on' : ''} onClick={() => { setSize(x); setMsg('') }}>{x}</button>)}
              </div>
            </div>
          )}

          <div className="opt">
            <p>Quantity :</p>
            <div className="qty-row">
              <QtyStepper value={qtyNow} onChange={setQty} max={maxQty} />
              {lowStock && p.stock > 0 && <small className="low">🔥 Only {p.stock} left!</small>}
            </div>
            {available > 0 && qtyNow >= available && <p className="qty-max">Maximum available quantity ({available}) selected</p>}
            <label className="stock-check">
              <input type="checkbox" checked={showStock} onChange={(e) => setShowStock(e.target.checked)} />
              <span className="box" aria-hidden />
              Show available quantity
            </label>
            {showStock && <p className="stock-info">📦 <b>{p.stock.toLocaleString()}</b> pieces available</p>}
          </div>

          <div className="ship-box">
            <b>{p.freeShipping ? 'Free shipping' : 'Shipping: US $1.99'}</b>
            <span>Estimated delivery on <b>{deliver}</b> · to Pakistan</span>
          </div>

          {msg && <p className="err">{msg}</p>}
          <div className="cta">
            <button className="buy" onClick={() => addNow(true)}>Buy now</button>
            <button className="addc" onClick={() => addNow(false)}>Add to cart</button>
          </div>

          <ul className="protect">
            <li>🛡 <b>Tricon Buyer Protection</b> — full refund if the item doesn't arrive or isn't as described</li>
            <li>↩ 30-day free returns</li>
            <li>🔒 Secure payments</li>
          </ul>
        </div>
      </div>

      <section className="tabs-card" id="reviews">
        <div className="tab-head">
          <button className={tab === 'desc' ? 'on' : ''} onClick={() => setTab('desc')}>Description</button>
          <button className={tab === 'spec' ? 'on' : ''} onClick={() => setTab('spec')}>Specifications</button>
          <button className={tab === 'reviews' ? 'on' : ''} onClick={() => setTab('reviews')}>Reviews ({p.reviews.toLocaleString()})</button>
        </div>
        <div className="tab-body">
          {tab === 'desc' && (
            <>
              <p>{p.description}</p>
              <div className="desc-imgs">{p.images.slice(1, 4).map((s) => <img key={s} src={s} alt="" loading="lazy" />)}</div>
            </>
          )}
          {tab === 'spec' && (
            <table className="spec">
              <tbody>{p.specs.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody>
            </table>
          )}
          {tab === 'reviews' && (
            <div className="reviews">
              <div className="score"><b>{p.rating}</b><span className="star">★★★★★</span><small>{p.reviews.toLocaleString()} reviews</small></div>
              {reviewsData.map(([n, r, t]) => (
                <div className="rev" key={n}><b>{n}</b><span className="star">{'★'.repeat(r)}{'☆'.repeat(5 - r)}</span><p>{t}</p></div>
              ))}
            </div>
          )}
        </div>
      </section>

      <ProductSection
        eyebrow="Similar picks"
        title="Related Products"
        subtitle={''}
        state={relatedState}
        badge={(x) => (x.categorySlug === p.categorySlug ? 'SIMILAR' : '')}
        cta={{ to: catHref(p.categorySlug), label: `View all ${p.category} →` }}
      />
    </div>
  )
}
