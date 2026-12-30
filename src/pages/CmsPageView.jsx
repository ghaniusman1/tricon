import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import SEO from '../components/SEO.jsx'
import { getPage } from '../api/index.js'
import { useSettings } from '../context/SettingsContext.jsx'

const SPACER_SIZES = { sm: 16, md: 32, lg: 56 }

function renderActionLink(url, label, cls) {
  const isExternal = /^https?:\/\//i.test(url || '')
  if (isExternal) {
    return <a href={url} className={cls} target="_blank" rel="noopener noreferrer">{label}</a>
  }
  return <Link to={url || '/'} className={cls}>{label}</Link>
}

export default function CmsPageView() {
  const { slug } = useParams()
  const { get } = useSettings()
  const siteTitle = get('site.title', 'Tricon')
  const [page, setPage] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    setPage(null)
    setErr(null)
    getPage(slug).then(setPage).catch((e) => setErr(e.message || 'Page not found'))
  }, [slug])

  if (err) {
    return (
      <div className="container empty">
        <h2>Page not found</h2>
        <p style={{ color: '#6b7280', marginBottom: 16 }}>The page you are looking for does not exist or is not published yet.</p>
        <Link to="/" className="btn-red">Back to Home</Link>
      </div>
    )
  }

  if (!page) return <div className="container empty"><p>Loading…</p></div>

  let blocks = []
  try {
    const parsed = JSON.parse(page.contentJson || '[]')
    blocks = Array.isArray(parsed) ? parsed : []
  } catch {
    blocks = []
  }

  return (
    <article className="container cms-page">
      <SEO
        title={`${page.title} - ${siteTitle}`}
        description={page.metaDescription || page.title}
        canonical={`${window.location.origin}/page/${page.slug}`}
        type="article"
      />
      <header className="cms-page-head">
        <h1>{page.title}</h1>
        {page.metaDescription && <p className="cms-page-lead">{page.metaDescription}</p>}
      </header>

      <div className="cms-page-body">
        {blocks.map((b, i) => {
          const props = b.props || {}
          const align = props.align || 'left'

          if (b.type === 'heading') {
            const Tag = ['h2', 'h3', 'h4'].includes(props.level) ? props.level : 'h2'
            return <Tag key={i} className="cms-heading" style={{ textAlign: align }}>{props.text}</Tag>
          }

          if (b.type === 'paragraph') {
            return <p key={i} className="cms-paragraph" style={{ textAlign: align }}>{props.text}</p>
          }

          if (b.type === 'image' && props.url) {
            return (
              <figure key={i} className="cms-figure">
                <img src={props.url} alt={props.alt || page.title} />
                {props.caption && <figcaption>{props.caption}</figcaption>}
              </figure>
            )
          }

          if (b.type === 'button' && props.label) {
            const cls = props.style === 'outline' ? 'btn-outline' : 'btn-red'
            return (
              <div key={i} className="cms-btn-wrap" style={{ textAlign: align }}>
                {renderActionLink(props.url, props.label, cls)}
              </div>
            )
          }

          if (b.type === 'list') {
            const listItems = (props.items || '')
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean)
            const ListTag = props.ordered ? 'ol' : 'ul'
            return (
              <ListTag key={i} className="cms-list">
                {listItems.map((item, j) => <li key={j}>{item}</li>)}
              </ListTag>
            )
          }

          if (b.type === 'quote') {
            return (
              <blockquote key={i} className="cms-quote">
                <p>{props.text}</p>
                {props.cite && <cite>— {props.cite}</cite>}
              </blockquote>
            )
          }

          if (b.type === 'callout') {
            const tone = ['info', 'tip', 'warning'].includes(props.tone) ? props.tone : 'info'
            return (
              <div key={i} className={`cms-callout cms-callout-${tone}`}>
                {props.title && <strong>{props.title}</strong>}
                <p>{props.text}</p>
              </div>
            )
          }

          if (b.type === 'divider') {
            return <hr key={i} className="cms-divider" />
          }

          if (b.type === 'spacer') {
            const px = SPACER_SIZES[props.size] || 32
            return <div key={i} style={{ height: px }} aria-hidden="true" />
          }

          return null
        })}
      </div>
    </article>
  )
}
