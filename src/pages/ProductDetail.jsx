import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import SEO from '../components/SEO.jsx'
import { getProduct, getProductBySlug, getRelatedProducts, getProductReviews, createReview, uploadReviewImage } from '../api/index.js'
import { useAsync } from '../hooks.js'
import { catHref, money, sold, formatDate } from '../utils/format.js'
import WishlistHeart from '../components/WishlistHeart.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { getUnitPrice } from '../utils/pricing.js'
import { useCart } from '../context/CartContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import ProductSection from '../components/ProductSection.jsx'
import QtyStepper from '../components/QtyStepper.jsx'
import { ProductSkeleton, ErrorBox } from '../components/Status.jsx'

const PLACEHOLDER = 'https://picsum.photos/seed/placeholder/400/400'

export default function ProductDetail() {
  const { id, slug } = useParams()
  const isSlugRoute = !!slug
  const lookup      = isSlugRoute ? slug : id
  const invalidLookup = !lookup || lookup === '0'

  const product     = useAsync(() => invalidLookup ? null : (isSlugRoute ? getProductBySlug(lookup) : getProduct(lookup)), [lookup, invalidLookup])
  const p           = product.data
  const relatedId   = p?.id
  const relatedState = useAsync(() => relatedId ? getRelatedProducts(relatedId, 5) : [], [relatedId])
  const reviewsState = useAsync(() => relatedId ? getProductReviews(relatedId) : [], [relatedId])
  const { add, room, clear } = useCart()
  const { showSuccess } = useToast()
  const { user } = useAuth()
  const { get } = useSettings()
  const siteTitle = get('site.title', 'Tricon')
  const returnDays = get('shipping.return_days', '30')
  const showStockSetting = get('catalog.show_stock', 'true') !== 'false'
  const nav = useNavigate()

  const [img,       setImg]       = useState(0)
  const [color,     setColor]     = useState(null)
  const [size,      setSize]      = useState(null)
  const [qty,       setQty]       = useState(1)
  const [tab,       setTab]       = useState('desc')
  const [msg,       setMsg]       = useState('')
  const [showStock, setShowStock] = useState(false)

  /* Review submission state */
  const [reviewName,   setReviewName]   = useState('')
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewBody,   setReviewBody]   = useState('')
  const [reviewImageFile, setReviewImageFile] = useState(null)
  const [reviewImagePreview, setReviewImagePreview] = useState('')
  const [reviewSubmitting, setReviewSubmitting] = useState(false)
  const [reviewStatus, setReviewStatus] = useState(null) // 'success' | 'error'
  const [reviewMsg, setReviewMsg] = useState('')

  useEffect(() => {
    if (user && !reviewName) setReviewName(user.name || user.email || '')
  }, [user])

  useEffect(() => {
    setImg(0); setColor(null); setSize(null)
    setQty(1); setTab('desc'); setShowStock(false)
  }, [lookup])

  useEffect(() => {
    if (!p?.id) return
    try {
      const prev = JSON.parse(localStorage.getItem('tricon_recently_viewed') || '[]')
      const clean = Array.isArray(prev) ? prev.filter((x) => x.id !== p.id) : []
      const entry = {
        id: p.id, slug: p.slug, title: p.title, image: p.image, price: p.price,
        oldPrice: p.oldPrice, discount: p.discount, rating: p.rating, sold: p.sold,
        effectivePrice: p.effectivePrice, effectiveDiscount: p.effectiveDiscount,
        categoryDiscountPercent: p.categoryDiscountPercent, colors: p.colors,
      }
      localStorage.setItem('tricon_recently_viewed', JSON.stringify([entry, ...clean].slice(0, 8)))
    } catch { /* ignore storage errors */ }
  }, [p?.id])

  // Guard against invalid / missing product lookups (e.g. /product/0 or /p/0)
  if (invalidLookup) {
    return (
      <div className="container empty">
        <h2>Product not found</h2>
        <Link to="/products" className="btn-red">Back to shop</Link>
      </div>
    )
  }

  if (product.error)  return <div className="container"><ErrorBox error={product.error} onRetry={product.reload} /></div>
  if (product.loading && String(p?.id) !== id) return <ProductSkeleton />
  if (!p) return (
    <div className="container empty">
      <h2>Product not found</h2>
      <Link to="/products" className="btn-red">Back to shop</Link>
    </div>
  )

  // API returns images[] and colors[] arrays; fall back to single image if needed
  const images = p.images?.length ? p.images : [p.image]
  const colors = p.colors || []
  const sizes  = p.sizes  || []
  const priceTiers = p.priceTiers || []

  const c = color || colors[0]?.name
  const pickThumb = (n) => { setImg(n); const col = colors[n]; if (col) setColor(col.name) }
  const sz        = sizes.length ? (size || sizes[0]) : '-'

  // Resolve size/color variant price override, then apply category discount + quantity tiers.
  const variantPrices = p.variantPrices || []
  const resolveVariantPrice = () => {
    if (!variantPrices.length) return p.effectivePrice > 0 ? p.effectivePrice : p.price
    const s = (sz && sz !== '-' ? sz : '').trim().toLowerCase()
    const col = (c || '').trim().toLowerCase()
    const exact = s && col && variantPrices.find((v) => v.size?.trim().toLowerCase() === s && v.color?.trim().toLowerCase() === col && Number(v.price) > 0)
    const bySize = s && variantPrices.find((v) => v.size?.trim().toLowerCase() === s && !v.color?.trim() && Number(v.price) > 0)
    const byColor = col && variantPrices.find((v) => !v.size?.trim() && v.color?.trim().toLowerCase() === col && Number(v.price) > 0)
    const matched = exact || bySize || byColor
    if (!matched) return p.effectivePrice > 0 ? p.effectivePrice : p.price
    const catDisc = Number(p.categoryDiscountPercent || 0)
    return catDisc > 0 ? Math.round(Number(matched.price) * (1 - catDisc / 100) * 100) / 100 : Number(matched.price)
  }
  const baseUnitPrice = resolveVariantPrice()
  const unitPriceForQty = (qty) => getUnitPrice(baseUnitPrice, priceTiers, qty)

  const deliver   = formatDate(Date.now() + 12 * 864e5)
  const available = room(p.id, p.stock)
  const maxQty    = Math.max(1, available)
  const qtyNow    = Math.min(qty, maxQty)
  const currentUnitPrice = unitPriceForQty(qtyNow)
  const lowStock  = p.stock <= 5

  const addNow = (go) => {
    if (available <= 0) return setMsg(`You already have all ${p.stock} available pieces in your cart`)
    // Buy Now replaces the cart with only this product so unrelated items aren't checked out.
    if (go) clear()
    const added = add({ ...p, price: baseUnitPrice }, { size: sz, color: c, qty: qtyNow })
    setQty(1)
    if (added > 0) {
      showSuccess(`Added ${added} × ${p.title} to cart`)
      setMsg('')
    } else {
      setMsg(`You already have all ${p.stock} available pieces in your cart`)
    }
    if (go) nav('/checkout')
  }

  const submitReview = async (e) => {
    e.preventDefault()
    setReviewStatus(null); setReviewMsg('')
    if (!reviewName.trim()) { setReviewStatus('error'); setReviewMsg('Name is required'); return }
    if (!reviewBody.trim()) { setReviewStatus('error'); setReviewMsg('Review text is required'); return }
    setReviewSubmitting(true)
    try {
      let uploadedUrl = ''
      if (reviewImageFile) {
        const up = await uploadReviewImage(p.id, reviewImageFile)
        uploadedUrl = up?.imageUrl || ''
      }
      const res = await createReview(p.id, {
        displayName: reviewName.trim(),
        rating: reviewRating,
        body: reviewBody.trim(),
        imageUrl: uploadedUrl,
      })
      setReviewStatus('success')
      setReviewMsg(res?.pendingApproval
        ? 'Thank you! Your review was submitted and is pending admin approval.'
        : 'Review submitted successfully.')
      setReviewName(user?.name || ''); setReviewRating(5); setReviewBody('')
      setReviewImageFile(null); setReviewImagePreview('')
      reviewsState.reload()
    } catch (e) {
      setReviewStatus('error'); setReviewMsg(e.message || 'Failed to submit review')
    } finally {
      setReviewSubmitting(false)
    }
  }

  const reviews = reviewsState.data || []

  const seoTitle = `${p.title} - Tricon`
  const seoDesc  = p.description?.slice(0, 160) || `${p.title} - ${money(baseUnitPrice)}`
  const seoImage = p.images?.[0] || p.image
  const seoUrl   = `${window.location.origin}/p/${p.slug || p.id}`

  return (
    <div className="container pdp-page">
      <SEO title={seoTitle} description={seoDesc} canonical={seoUrl} image={seoImage} type="product" />
      <div className="crumbs">
        <Link to="/">Home</Link> ›{' '}
        <Link to={catHref(p.categorySlug)}>{p.categoryName || p.categorySlug}</Link> ›{' '}
        {p.brandName && p.brandSlug && p.brandIsActive !== false && (
          <><Link to={`/brand/${p.brandSlug}`}>{p.brandName}</Link> ›{' '}</>
        )}
        <span>{p.title.slice(0, 40)}…</span>
      </div>

      <div className="pdp">
        {/* Gallery */}
        <div className="gallery">
          <div className="thumbs">
            {images.map((src, n) => (
              <img key={n} src={src} alt="" className={n === img ? 'on' : ''}
                onMouseEnter={() => setImg(n)} onClick={() => pickThumb(n)}
                onError={(e) => { e.target.src = PLACEHOLDER }} />
            ))}
          </div>
          <img className="main" src={images[img]} alt={p.title} onError={(e) => { e.target.src = PLACEHOLDER }} />
        </div>

{/* Info */}
        <div className="pdp-info">
          {p.brandName && p.brandSlug && p.brandIsActive !== false && (
            <Link to={`/brand/${p.brandSlug}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 6, fontSize: '0.84rem', fontWeight: 700, color: '#2563eb', textDecoration: 'none' }}>
              {p.brandLogoUrl && <img src={p.brandLogoUrl} alt="" style={{ width: 20, height: 20, borderRadius: 4, objectFit: 'cover' }} />}
              <span>Brand: {p.brandName}</span>
            </Link>
          )}
          <h1>{p.title}</h1>
          <div className="meta-row">
            <span className="star">★ {p.rating}</span>
            <a href="#reviews" onClick={() => setTab('reviews')}>
              {p.reviews.toLocaleString()} reviews
            </a>
            <span>{sold(p.sold)} sold</span>
            {p.sku && <span>SKU: <b>{p.sku}</b></span>}
          </div>

          <div className="price-box">
            <div className="now">{money(currentUnitPrice)}</div>
            {Math.max(p.oldPrice || 0, p.price) > currentUnitPrice && <s>{money(Math.max(p.oldPrice || 0, p.price))}</s>}
            {(p.effectiveDiscount > 0 || p.discount > 0) && (
              <span className="off">-{p.effectiveDiscount > 0 ? p.effectiveDiscount : p.discount}%</span>
            )}
            {p.categoryDiscountPercent > 0 && (
              <span className="status-badge delivered">Category Sale -{p.categoryDiscountPercent}%</span>
            )}
          </div>

          {/* Colors */}
          {colors.length > 0 && (
            <div className="opt">
              <p>Color: <b>{c}</b></p>
              <div className="swatch-row">
                {colors.map((x, n) => (
                  <button key={x.name} className={x.name === c ? 'on' : ''}
                    onClick={() => { setColor(x.name); setImg(n % images.length) }}
                    title={x.name}>
                    <img src={images[n % images.length]} alt={x.name} onError={(e) => { e.target.src = PLACEHOLDER }} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Sizes */}
          {sizes.length > 0 && (
            <div className="opt">
              <p>Size: <b>{size || 'Select'}</b></p>
              <div className="size-row">
                {sizes.map((x) => (
                  <button key={x} className={x === size ? 'on' : ''}
                    onClick={() => { setSize(x); setMsg('') }}>
                    {x}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity */}
          <div className="opt">
            <p>Quantity:</p>
            <div className="qty-row">
              <QtyStepper value={qtyNow} onChange={setQty} max={maxQty} />
              {lowStock && p.stock > 0 && <small className="low">🔥 Only {p.stock} left!</small>}
            </div>
            {available > 0 && qtyNow >= available && (
              <p className="qty-max">Maximum available quantity ({available}) selected</p>
            )}
            {showStockSetting && (
              <p className="stock-info">
                {p.stock > 0 ? <>📦 <b>{p.stock.toLocaleString()}</b> pieces available</> : <span className="err">Out of stock</span>}
              </p>
            )}
          </div>

          <div className="ship-box">
            <b>{p.freeShipping ? 'Free shipping' : 'Shipping: US $1.99'}</b>
            <span>Estimated delivery on <b>{deliver}</b> · to United States</span>
          </div>

          {p.videoUrl && (() => {
            const m = p.videoUrl.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/)
            const embedUrl = m ? `https://www.youtube.com/embed/${m[1]}` : null
            if (!embedUrl) return null
            return (
              <div className="pd-video-box" style={{ margin: '14px 0', borderRadius: 12, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
                <iframe
                  width="100%"
                  height="240"
                  src={embedUrl}
                  title={`${p.title} video`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  style={{ border: 0, display: 'block' }}
                />
              </div>
            )
          })()}

          {msg && <p className="err">{msg}</p>}
          <div className="cta">
            <button className="buy"  onClick={() => addNow(true)}>Buy now</button>
            <button className="addc" onClick={() => addNow(false)}>Add to cart</button>
            <WishlistHeart product={p} className="pd-wish-btn" />
          </div>

          <ul className="protect">
            <li>🛡 <b>{siteTitle} Buyer Protection</b> — full refund if the item doesn't arrive or isn't as described</li>
            <li>↩ {returnDays}-day free returns</li>
            <li>🔒 Secure payments</li>
          </ul>
        </div>
      </div>

      {/* Tabs */}
      <section className="tabs-card" id="reviews">
        <div className="tab-head">
          <button className={tab === 'desc'    ? 'on' : ''} onClick={() => setTab('desc')}>Description</button>
          <button className={tab === 'spec'    ? 'on' : ''} onClick={() => setTab('spec')}>Specifications</button>
          <button className={tab === 'reviews' ? 'on' : ''} onClick={() => setTab('reviews')}>
            Reviews ({p.reviews.toLocaleString()})
          </button>
        </div>
        <div className="tab-body">
          {tab === 'desc' && (
            <>
              <p>{p.description}</p>
              <div className="desc-imgs">
                {images.slice(1, 4).map((src) => <img key={src} src={src} alt="" loading="lazy" onError={(e) => { e.target.src = PLACEHOLDER }} />)}
              </div>
            </>
          )}

          {tab === 'spec' && (
            p.specs?.length > 0 ? (
              <table className="spec">
                <tbody>
                  {p.specs.map((s) => (
                    <tr key={s.key}><th>{s.key}</th><td>{s.value}</td></tr>
                  ))}
                </tbody>
              </table>
            ) : <p>No specifications available.</p>
          )}

          {tab === 'reviews' && (
            <div className="reviews">
              <div className="rev-summary-card">
                <div className="score">
                  <b>{p.rating || '5.0'}</b>
                  <span className="star">★★★★★</span>
                  <small>{p.reviews.toLocaleString()} verified reviews</small>
                </div>
                <div className="rev-summary-note">
                  <h4>Customer Reviews</h4>
                  <p>Share your honest feedback — no login required. Photos are optional; all reviews are reviewed by our team before publishing.</p>
                </div>
              </div>

              {/* Guest & Customer Review submission form */}
              <form onSubmit={submitReview} className="review-form" noValidate>
                <h3>Write a review</h3>
                {reviewStatus === 'success' && (
                  <p className="review-msg success">{reviewMsg}</p>
                )}
                {reviewStatus === 'error' && (
                  <p className="review-msg error">{reviewMsg}</p>
                )}
                <div className="form-row">
                  <label>Your name *</label>
                  <input
                    required
                    value={reviewName}
                    onChange={(e) => setReviewName(e.target.value)}
                    placeholder="e.g. Alex Johnson"
                  />
                </div>
                <div className="form-row">
                  <label>Rating *</label>
                  <div className="star-picker">
                    {[5,4,3,2,1].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className={star <= reviewRating ? 'on' : ''}
                        onClick={() => setReviewRating(star)}
                        aria-label={`${star} stars`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>
                <div className="form-row">
                  <label>Your review *</label>
                  <textarea
                    required
                    value={reviewBody}
                    onChange={(e) => setReviewBody(e.target.value)}
                    placeholder="Share your experience with this product…"
                  />
                </div>
                <div className="form-row">
                  <label>Add photo (optional)</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        setReviewImageFile(file)
                        setReviewImagePreview(URL.createObjectURL(file))
                        e.target.value = ''
                      }}
                    />
                    <small style={{ color: '#64748b' }}>Recommended: 800×800 px (JPG, PNG, WebP)</small>
                    {reviewImagePreview && (
                      <div style={{ position: 'relative', width: 56, height: 56, borderRadius: 8, overflow: 'hidden', border: '1px solid #cbd5e1' }}>
                        <img src={reviewImagePreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <button
                          type="button"
                          onClick={() => { setReviewImageFile(null); setReviewImagePreview('') }}
                          style={{ position: 'absolute', top: 2, right: 2, width: 18, height: 18, borderRadius: '50%', border: 0, background: 'rgba(15,23,42,.8)', color: '#fff', fontSize: 10, cursor: 'pointer' }}
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="submit"
                  className="btn-red"
                  disabled={reviewSubmitting}
                >
                  {reviewSubmitting ? 'Submitting…' : 'Submit review'}
                </button>
              </form>

              {reviewsState.loading && <p style={{ color: 'var(--muted)' }}>Loading reviews…</p>}
              {reviews.length === 0 && !reviewsState.loading && <p className="rev-empty">No approved reviews yet. Be the first to review this product!</p>}
              <div className="rev-list">
                {reviews.map((r) => (
                  <div className="rev" key={r.id}>
                    <div className="rev-head">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="rev-avatar">{(r.displayName || 'G').charAt(0).toUpperCase()}</span>
                        <div>
                          <b>{r.displayName}</b>
                          <div className="star">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</div>
                        </div>
                      </div>
                      <small style={{ color: '#64748b' }}>{r.createdAt ? formatDate(r.createdAt) : ''}</small>
                    </div>
                    <p>{r.body}</p>
                    {r.imageUrl && (
                      <a href={r.imageUrl} target="_blank" rel="noopener noreferrer" className="rev-photo-link">
                        <img src={r.imageUrl} alt="Customer review" className="rev-photo" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <ProductSection
        eyebrow="Similar picks"
        title="Related Products"
        subtitle=""
        state={relatedState}
        badge={(x) => (x.categorySlug === p.categorySlug ? 'SIMILAR' : '')}
        cta={{ to: catHref(p.categorySlug), label: `View all ${p.categoryName || p.categorySlug} →` }}
      />
    </div>
  )
}
