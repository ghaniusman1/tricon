/** Centered section heading: small pill + big title (+ optional subtitle). */
export default function SectionHead({ eyebrow, title, subtitle, tone = 'brand' }) {
  return (
    <div className="sec-head">
      {eyebrow && <span className={`eyebrow ${tone === 'fresh' ? 'fresh' : ''}`}>{eyebrow}</span>}
      <h2>{title}</h2>
      {subtitle && <p>{subtitle}</p>}
    </div>
  )
}
