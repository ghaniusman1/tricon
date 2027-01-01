import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import SEO from '../components/SEO.jsx'
import InfoLayout from '../components/InfoLayout.jsx'
import Accordion from '../components/Accordion.jsx'
import { getPage } from '../api/index.js'
import { useSettings } from '../context/SettingsContext.jsx'

const SPACER_SIZES = { sm: 16, md: 32, lg: 56 }

export function parsePageContent(contentJson) {
  if (!contentJson) return { columns: 1, blocks: [] }
  try {
    const parsed = JSON.parse(contentJson)
    if (Array.isArray(parsed)) return { columns: 1, blocks: parsed }
    if (parsed && typeof parsed === 'object') {
      const cols = Math.min(4, Math.max(1, Number(parsed.columns) || 1))
      const blocks = Array.isArray(parsed.blocks) ? parsed.blocks : []
      return { columns: cols, blocks }
    }
    return { columns: 1, blocks: [] }
  } catch {
    return { columns: 1, blocks: [] }
  }
}

export function useCmsPage(slug) {
  const [page, setPage] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    getPage(slug)
      .then((res) => { if (active) setPage(res) })
      .catch((e) => { if (active) { setPage(null); setError(e?.message || 'Not found') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [slug])

  const { columns, blocks } = parsePageContent(page?.contentJson)

  return { page, blocks, columns, loading, error }
}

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

  if (!page) return <InfoLayout title="Loading…" intro=" "><p className="odv-muted">Loading page…</p></InfoLayout>

  const { columns, blocks } = parsePageContent(page.contentJson)

  return (
    <InfoLayout title={page.title} intro={page.metaDescription || ''}>
      <SEO
        title={`${page.title} - ${siteTitle}`}
        description={page.metaDescription || page.title}
        canonical={`${window.location.origin}/page/${page.slug}`}
        type="article"
      />
      <CmsBlockList blocks={blocks} columns={columns} title={page.title} />
    </InfoLayout>
  )
}

export function CmsBlockList({ blocks = [], columns = 1, title = '' }) {
  const cols = Math.min(4, Math.max(1, Number(columns) || 1))
  return (
    <div className={`cms-page-body${cols > 1 ? ` cms-cols-${cols}` : ''}`}>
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
              <img src={props.url} alt={props.alt || title} />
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

        if (b.type === 'faq') {
          const faqItems = (Array.isArray(props.items) ? props.items : [])
            .filter((qa) => qa?.q && qa?.a)
            .map((qa) => [qa.q, qa.a])
          if (faqItems.length === 0) return null
          return <Accordion key={i} items={faqItems} />
        }

        if (b.type === 'mission_vision') {
          return (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, margin: '18px 0' }}>
              {props.imageUrl && (
                <figure className="cms-figure" style={{ gridColumn: '1 / -1', margin: 0 }}>
                  <img src={props.imageUrl} alt={props.missionTitle || 'Mission & Vision'} style={{ maxHeight: 300, width: '100%', objectFit: 'cover', borderRadius: 12 }} />
                </figure>
              )}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 18 }}>
                <h3 style={{ margin: '0 0 8px', color: '#0f172a' }}>{props.missionTitle || 'Our Mission'}</h3>
                <p style={{ margin: 0, color: '#475569', lineHeight: 1.6 }}>{props.missionText}</p>
              </div>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 18 }}>
                <h3 style={{ margin: '0 0 8px', color: '#0f172a' }}>{props.visionTitle || 'Our Vision'}</h3>
                <p style={{ margin: 0, color: '#475569', lineHeight: 1.6 }}>{props.visionText}</p>
              </div>
            </div>
          )
        }

        if (b.type === 'stats') {
          const rows = (props.items || '')
            .split('\n')
            .map((line) => line.split('|').map((s) => s.trim()))
            .filter(([val, lbl]) => val && lbl)
          return (
            <div key={i} className="info-stats" style={{ margin: '18px 0' }}>
              {rows.map(([val, lbl], idx) => (
                <div key={idx}><b>{val}</b><span>{lbl}</span></div>
              ))}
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
  )
}
