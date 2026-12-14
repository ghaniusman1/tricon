/** Small loading / error pieces shared by every page that calls the API. */

export function Spinner({ label = 'Loading…' }) {
  return <div className="spinner-box" role="status"><i className="spinner" /><span>{label}</span></div>
}

export function ErrorBox({ error, onRetry }) {
  return (
    <div className="empty err-box" role="alert">
      <h3>Something went wrong</h3>
      <p>{error?.message || 'Please try again.'}</p>
      {onRetry && <button type="button" className="btn-red" onClick={onRetry}>Try again</button>}
    </div>
  )
}

/** Product page placeholder: same layout as the real page (gallery on the left, info on the right). */
export function ProductSkeleton() {
  return (
    <div className="container pdp-page" aria-busy="true" aria-label="Loading product">
      <div className="sk-line" style={{ width: 260, height: 14, marginBottom: 14 }} />
      <div className="pdp pdp-sk">
        <div className="sk-gallery">
          <div className="sk-thumbs">{[0, 1, 2, 3, 4].map((i) => <i key={i} className="sk-box" />)}</div>
          <i className="sk-box sk-main" />
        </div>
        <div className="sk-info">
          <i className="sk-line" style={{ width: '90%', height: 22 }} />
          <i className="sk-line" style={{ width: '60%', height: 22 }} />
          <i className="sk-line" style={{ width: '40%', height: 14, marginTop: 6 }} />
          <i className="sk-box" style={{ height: 84, marginTop: 10 }} />
          <i className="sk-line" style={{ width: 90, height: 14, marginTop: 10 }} />
          <div className="sk-row">{[0, 1, 2, 3].map((i) => <i key={i} className="sk-box" style={{ width: 54, height: 54 }} />)}</div>
          <i className="sk-line" style={{ width: 70, height: 14, marginTop: 10 }} />
          <div className="sk-row">{[0, 1, 2, 3, 4].map((i) => <i key={i} className="sk-box" style={{ width: 48, height: 38 }} />)}</div>
          <div className="sk-row" style={{ marginTop: 14 }}>
            <i className="sk-box" style={{ flex: 1, height: 48, borderRadius: 999 }} />
            <i className="sk-box" style={{ flex: 1, height: 48, borderRadius: 999 }} />
          </div>
        </div>
      </div>
    </div>
  )
}

/** Grey placeholder cards with the same shape as ShowcaseCard. */
export function CardSkeletons({ n = 5 }) {
  return Array.from({ length: n }, (_, i) => (
    <div className="tcard sk" key={i} aria-hidden>
      <div className="timg" />
      <div className="tbody"><i /><i className="short" /><i className="mid" /></div>
    </div>
  ))
}
