import { useState } from 'react'
import { Link } from 'react-router-dom'
import { uploadAdminImage } from '../api/index.js'
import GridPagination, { paginate } from './GridPagination.jsx'
import { formatDate } from '../utils/format.js'

const BLOCK_TYPES = [
  { type: 'heading', label: 'Heading', icon: 'H' },
  { type: 'paragraph', label: 'Paragraph', icon: '¶' },
  { type: 'image', label: 'Image', icon: '🖼️' },
  { type: 'mission_vision', label: 'Mission & Vision', icon: '🎯' },
  { type: 'stats', label: 'Stats Row', icon: '📊' },
  { type: 'button', label: 'Button / CTA', icon: '🔘' },
  { type: 'list', label: 'List', icon: '•' },
  { type: 'quote', label: 'Quote', icon: '“”' },
  { type: 'callout', label: 'Callout Box', icon: '💡' },
  { type: 'faq', label: 'FAQ Accordion', icon: '❓' },
  { type: 'divider', label: 'Divider', icon: '—' },
  { type: 'spacer', label: 'Spacer', icon: '↕' },
]

function slugify(str) {
  return (str || '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function defaultProps(type) {
  switch (type) {
    case 'heading': return { level: 'h2', text: '', align: 'left' }
    case 'paragraph': return { text: '', align: 'left' }
    case 'image': return { url: '', alt: '', caption: '' }
    case 'mission_vision': return { missionTitle: 'Our Mission', missionText: '', visionTitle: 'Our Vision', visionText: '', imageUrl: '' }
    case 'stats': return { items: 'US Wide | Fast Shipping\n30 Days | Easy Returns\nFast | US Support' }
    case 'button': return { label: 'Shop Now', url: '/products', style: 'primary', align: 'left' }
    case 'list': return { ordered: false, items: '' }
    case 'quote': return { text: '', cite: '' }
    case 'callout': return { title: 'Note', text: '', tone: 'info' }
    case 'faq': return { items: [{ q: '', a: '' }] }
    case 'spacer': return { size: 'md' }
    default: return {}
  }
}

function parsePageContent(json) {
  try {
    const parsed = JSON.parse(json || '[]')
    if (Array.isArray(parsed)) return { columns: 1, blocks: parsed }
    if (parsed && typeof parsed === 'object') {
      return {
        columns: Math.min(4, Math.max(1, Number(parsed.columns) || 1)),
        blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
      }
    }
    return { columns: 1, blocks: [] }
  } catch {
    return { columns: 1, blocks: [] }
  }
}

const PAGE_TEMPLATES = [
  {
    id: 'blank',
    name: 'Blank Page',
    title: '',
    metaDescription: '',
    blocks: [
      { type: 'heading', props: { level: 'h2', text: 'Section Heading', align: 'left' } },
      { type: 'paragraph', props: { text: 'Start writing your page content here…', align: 'left' } },
    ],
  },
  {
    id: 'about',
    name: 'About Us (Mission & Vision)',
    title: 'About Us',
    slug: 'about',
    metaDescription: 'Learn about our mission, vision, quality promise, and US customer support.',
    blocks: [
      { type: 'heading', props: { level: 'h2', text: 'Built for Everyday Value', align: 'left' } },
      { type: 'paragraph', props: { text: 'We partner directly with trusted brands and suppliers to bring quality products across the United States with fast shipping and 30-day returns.', align: 'left' } },
      { type: 'mission_vision', props: { missionTitle: 'Our Mission', missionText: 'Deliver quality products across the United States with transparent pricing, fast shipping, and reliable buyer protection.', visionTitle: 'Our Vision', visionText: 'To be the most trusted online marketplace where everyday shoppers and quality brands thrive together.', imageUrl: '' } },
      { type: 'stats', props: { items: 'US Wide | Fast Shipping\n30 Days | Easy Returns\nFast | US Support' } },
      { type: 'callout', props: { title: 'Buyer Protection', text: 'Every order is covered by our 100% money-back guarantee.', tone: 'info' } },
      { type: 'button', props: { label: 'Explore Products', url: '/products', style: 'primary', align: 'left' } },
    ],
  },
  {
    id: 'faq',
    name: 'FAQ / Help',
    title: 'Frequently Asked Questions',
    metaDescription: 'Answers to common questions about shipping, returns, and payments.',
    blocks: [
      {
        type: 'faq',
        props: {
          items: [
            { q: 'How long does US shipping take?', a: 'Standard US delivery takes 3–7 business days depending on your state.' },
            { q: 'What is your return policy?', a: 'You can return eligible items within 30 days of delivery for a full refund.' },
            { q: 'Which payment methods do you accept?', a: 'We accept major credit/debit cards (Stripe) and Cash on Delivery (COD) in supported areas.' },
            { q: 'How can I track my order?', a: 'Visit the Track Order page and enter your order number and checkout email.' },
          ],
        },
      },
    ],
  },
  {
    id: 'policy',
    name: 'Shipping & Returns Policy',
    title: 'Shipping & Returns Policy',
    metaDescription: 'US shipping zones, rates, processing times, and easy 30-day returns.',
    blocks: [
      { type: 'heading', props: { level: 'h1', text: 'Shipping & Returns Policy', align: 'left' } },
      { type: 'list', props: { ordered: false, items: 'Orders ship within 1–2 business days\nFree shipping available on qualifying orders & zones\n30-day hassle-free returns' } },
      { type: 'button', props: { label: 'Track Your Order', url: '/track-order', style: 'outline', align: 'left' } },
    ],
  },
  {
    id: 'promo',
    name: 'Seasonal Promo Landing',
    title: 'Special Deals & Offers',
    metaDescription: 'Save big on featured deals and limited-time offers.',
    blocks: [
      { type: 'heading', props: { level: 'h1', text: 'Limited-Time Seasonal Sale', align: 'center' } },
      { type: 'paragraph', props: { text: 'Shop curated discounts across electronics, home, and fashion while supplies last.', align: 'center' } },
      { type: 'button', props: { label: 'Shop SuperDeals', url: '/products?deal=1', style: 'primary', align: 'center' } },
    ],
  },
]

export default function PageManager({
  pages = [],
  onCreate,
  onUpdate,
  onDelete,
  showSuccess,
  showError,
}) {
  const [editing, setEditing] = useState(null) // null | { id?, title, slug, metaDescription, isPublished, blocks }
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all') // all | published | draft
  const [slugTouched, setSlugTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(1)

  const startNew = (tplId = 'blank') => {
    const tpl = PAGE_TEMPLATES.find((t) => t.id === tplId) || PAGE_TEMPLATES[0]
    setSlugTouched(false)
    setEditing({
      title: tpl.title,
      slug: tpl.title ? slugify(tpl.title) : '',
      metaDescription: tpl.metaDescription,
      isPublished: true,
      columns: 1,
      blocks: tpl.blocks.map((b) => ({ ...b, props: { ...b.props } })),
    })
  }

  const startEdit = (p) => {
    setSlugTouched(true)
    const parsed = parsePageContent(p.contentJson)
    setEditing({
      id: p.id,
      title: p.title || '',
      slug: p.slug || '',
      metaDescription: p.metaDescription || '',
      isPublished: Boolean(p.isPublished),
      columns: parsed.columns,
      blocks: parsed.blocks,
    })
  }

  const duplicatePage = async (p) => {
    try {
      await onCreate({
        title: `${p.title} (Copy)`,
        slug: `${p.slug}-copy-${Date.now().toString().slice(-4)}`,
        metaDescription: p.metaDescription || '',
        contentJson: p.contentJson || '[]',
        isPublished: false,
      })
      showSuccess?.('Page duplicated as draft')
    } catch (e) {
      showError?.(e.message || 'Failed to duplicate page')
    }
  }

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete page "${p.title}"?`)) return
    try {
      await onDelete(p.id)
      showSuccess?.('Page deleted')
    } catch (e) {
      showError?.(e.message || 'Failed to delete page')
    }
  }

  const addBlock = (type) => {
    setEditing((prev) => ({
      ...prev,
      blocks: [...prev.blocks, { type, props: defaultProps(type) }],
    }))
  }

  const updateBlock = (idx, patch) => {
    setEditing((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b, i) => (i === idx ? { ...b, props: { ...(b.props || {}), ...patch } } : b)),
    }))
  }

  const moveBlock = (idx, dir) => {
    setEditing((prev) => {
      const next = [...prev.blocks]
      const target = idx + dir
      if (target < 0 || target >= next.length) return prev
      ;[next[idx], next[target]] = [next[target], next[idx]]
      return { ...prev, blocks: next }
    })
  }

  const duplicateBlock = (idx) => {
    setEditing((prev) => {
      const copy = JSON.parse(JSON.stringify(prev.blocks[idx]))
      const next = [...prev.blocks]
      next.splice(idx + 1, 0, copy)
      return { ...prev, blocks: next }
    })
  }

  const removeBlock = (idx) => {
    setEditing((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((_, i) => i !== idx),
    }))
  }

  const handleSave = async () => {
    if (!editing.title.trim()) return showError?.('Page title is required')
    const finalSlug = slugify(editing.slug || editing.title)
    if (!finalSlug) return showError?.('A valid URL slug is required')

    setSaving(true)
    try {
      const payload = {
        title: editing.title.trim(),
        slug: finalSlug,
        metaDescription: (editing.metaDescription || '').trim(),
        isPublished: Boolean(editing.isPublished),
        contentJson: JSON.stringify({ columns: Number(editing.columns) || 1, blocks: editing.blocks }),
      }
      if (editing.id) {
        await onUpdate(editing.id, { id: editing.id, ...payload })
        showSuccess?.('Page updated')
      } else {
        await onCreate(payload)
        showSuccess?.('Page created')
      }
      setEditing(null)
    } catch (e) {
      showError?.(e.message || 'Failed to save page')
    } finally {
      setSaving(false)
    }
  }

  const filtered = pages.filter((p) => {
    if (filter === 'published' && !p.isPublished) return false
    if (filter === 'draft' && p.isPublished) return false
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      return (p.title || '').toLowerCase().includes(q) || (p.slug || '').toLowerCase().includes(q)
    }
    return true
  })

  if (editing) {
    return (
      <div className="wp-cms-wrap">
        <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1>{editing.id ? `Edit Page: ${editing.title || 'Untitled'}` : 'Create New Page'}</h1>
            <p className="admin-subtitle">
              URL preview: <code>/page/{slugify(editing.slug || editing.title) || 'your-slug'}</code>
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {editing.id && editing.isPublished && (
              <Link to={`/page/${slugify(editing.slug || editing.title)}`} target="_blank" className="btn-outline">View Live ↗</Link>
            )}
            <button type="button" className="btn-link" onClick={() => setEditing(null)}>← Back to Pages</button>
            <button type="button" className="btn-red" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save Page'}
            </button>
          </div>
        </div>

        <div className="wp-page-editor-grid">
          {/* Main block canvas */}
          <div className="admin-card wp-blocks-canvas">
            {!editing.id && (
              <div className="wp-field" style={{ marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid #e2e8f0' }}>
                <label>Start from Predefined Template</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {PAGE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      className="admin-btn-sm"
                      onClick={() => startNew(tpl.id)}
                    >
                      + {tpl.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="wp-field">
              <label>Page Title</label>
              <input
                className="admin-input wp-title-input"
                placeholder="e.g. About Us"
                value={editing.title}
                onChange={(e) => {
                  const title = e.target.value
                  setEditing((prev) => ({
                    ...prev,
                    title,
                    slug: slugTouched ? prev.slug : slugify(title),
                  }))
                }}
              />
            </div>

            <div className="wp-blocks-list">
              {editing.blocks.length === 0 && (
                <div className="wp-empty">No content blocks yet. Add a block below to start building your page.</div>
              )}
              {editing.blocks.map((b, idx) => (
                <div key={idx} className="wp-block-card">
                  <div className="wp-block-head">
                    <span className="wp-block-type">{BLOCK_TYPES.find((t) => t.type === b.type)?.label || b.type}</span>
                    <div className="wp-item-actions">
                      <button type="button" className="btn-icon" onClick={() => moveBlock(idx, -1)} disabled={idx === 0} title="Move up">↑</button>
                      <button type="button" className="btn-icon" onClick={() => moveBlock(idx, 1)} disabled={idx === editing.blocks.length - 1} title="Move down">↓</button>
                      <button type="button" className="btn-icon" onClick={() => duplicateBlock(idx)} title="Duplicate">⧉</button>
                      <button type="button" className="btn-icon danger" onClick={() => removeBlock(idx)} title="Delete">✕</button>
                    </div>
                  </div>

                  {b.type === 'heading' && (
                    <div className="wp-block-body">
                      <div className="wp-inline-row">
                        <select className="admin-input" style={{ maxWidth: 100 }} value={b.props?.level || 'h2'} onChange={(e) => updateBlock(idx, { level: e.target.value })}>
                          <option value="h2">H2</option>
                          <option value="h3">H3</option>
                          <option value="h4">H4</option>
                        </select>
                        <select className="admin-input" style={{ maxWidth: 120 }} value={b.props?.align || 'left'} onChange={(e) => updateBlock(idx, { align: e.target.value })}>
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                        <input className="admin-input" style={{ flex: 1 }} placeholder="Heading text" value={b.props?.text || ''} onChange={(e) => updateBlock(idx, { text: e.target.value })} />
                      </div>
                    </div>
                  )}

                  {b.type === 'paragraph' && (
                    <div className="wp-block-body">
                      <textarea className="admin-input" rows={4} placeholder="Write paragraph text…" value={b.props?.text || ''} onChange={(e) => updateBlock(idx, { text: e.target.value })} />
                      <select className="admin-input" style={{ maxWidth: 130, marginTop: 6 }} value={b.props?.align || 'left'} onChange={(e) => updateBlock(idx, { align: e.target.value })}>
                        <option value="left">Align Left</option>
                        <option value="center">Align Center</option>
                        <option value="right">Align Right</option>
                      </select>
                    </div>
                  )}

                  {b.type === 'image' && (
                    <div className="wp-block-body">
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <input className="admin-input" style={{ flex: 1, minWidth: 200 }} placeholder="Image URL (https://…)" value={b.props?.url || ''} onChange={(e) => updateBlock(idx, { url: e.target.value })} />
                        <label className="admin-btn-sm" style={{ cursor: 'pointer', margin: 0, whiteSpace: 'nowrap' }}>
                          Upload Image
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            style={{ display: 'none' }}
                            onChange={async (e) => {
                              const file = e.target.files?.[0]
                              e.target.value = ''
                              if (!file) return
                              try {
                                const res = await uploadAdminImage(file)
                                if (res?.url) { updateBlock(idx, { url: res.url }); showSuccess?.('Image uploaded') }
                              } catch (err) { showError?.(err.message || 'Image upload failed') }
                            }}
                          />
                        </label>
                      </div>
                      <div className="wp-inline-row" style={{ marginTop: 6 }}>
                        <input className="admin-input" placeholder="Alt text" value={b.props?.alt || ''} onChange={(e) => updateBlock(idx, { alt: e.target.value })} />
                        <input className="admin-input" placeholder="Caption (optional)" value={b.props?.caption || ''} onChange={(e) => updateBlock(idx, { caption: e.target.value })} />
                      </div>
                      <small style={{ color: '#64748b', display: 'block', marginTop: 4 }}>Recommended: 1200×675 px (16:9 landscape, JPG/PNG/WebP)</small>
                      {b.props?.url && (
                        <img src={b.props.url} alt={b.props.alt || ''} style={{ marginTop: 8, maxHeight: 160, borderRadius: 8, objectFit: 'cover' }} />
                      )}
                    </div>
                  )}

                  {b.type === 'mission_vision' && (
                    <div className="wp-block-body" style={{ display: 'grid', gap: 8 }}>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <input className="admin-input" style={{ flex: 1, minWidth: 200 }} placeholder="Banner Image URL (optional)" value={b.props?.imageUrl || ''} onChange={(e) => updateBlock(idx, { imageUrl: e.target.value })} />
                        <label className="admin-btn-sm" style={{ cursor: 'pointer', margin: 0, whiteSpace: 'nowrap' }}>
                          Upload Image
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            style={{ display: 'none' }}
                            onChange={async (e) => {
                              const file = e.target.files?.[0]
                              e.target.value = ''
                              if (!file) return
                              try {
                                const res = await uploadAdminImage(file)
                                if (res?.url) { updateBlock(idx, { imageUrl: res.url }); showSuccess?.('Image uploaded') }
                              } catch (err) { showError?.(err.message || 'Image upload failed') }
                            }}
                          />
                        </label>
                      </div>
                      <div className="wp-inline-row">
                        <input className="admin-input" placeholder="Mission Heading" value={b.props?.missionTitle || ''} onChange={(e) => updateBlock(idx, { missionTitle: e.target.value })} />
                        <input className="admin-input" placeholder="Vision Heading" value={b.props?.visionTitle || ''} onChange={(e) => updateBlock(idx, { visionTitle: e.target.value })} />
                      </div>
                      <small style={{ color: '#64748b' }}>Banner image recommended: 1200×500 px (wide banner, JPG/PNG/WebP)</small>
                      <div className="wp-inline-row">
                        <textarea className="admin-input" rows={3} placeholder="Mission description…" value={b.props?.missionText || ''} onChange={(e) => updateBlock(idx, { missionText: e.target.value })} />
                        <textarea className="admin-input" rows={3} placeholder="Vision description…" value={b.props?.visionText || ''} onChange={(e) => updateBlock(idx, { visionText: e.target.value })} />
                      </div>
                    </div>
                  )}

                  {b.type === 'stats' && (
                    <div className="wp-block-body">
                      <textarea className="admin-input" rows={3} placeholder="One per line: Value | Label (e.g. Millions | Products)" value={b.props?.items || ''} onChange={(e) => updateBlock(idx, { items: e.target.value })} />
                    </div>
                  )}

                  {b.type === 'button' && (
                    <div className="wp-block-body">
                      <div className="wp-inline-row">
                        <input className="admin-input" placeholder="Button label" value={b.props?.label || ''} onChange={(e) => updateBlock(idx, { label: e.target.value })} />
                        <input className="admin-input" placeholder="URL (e.g. /products)" value={b.props?.url || ''} onChange={(e) => updateBlock(idx, { url: e.target.value })} />
                        <select className="admin-input" style={{ maxWidth: 130 }} value={b.props?.style || 'primary'} onChange={(e) => updateBlock(idx, { style: e.target.value })}>
                          <option value="primary">Primary</option>
                          <option value="outline">Outline</option>
                        </select>
                        <select className="admin-input" style={{ maxWidth: 120 }} value={b.props?.align || 'left'} onChange={(e) => updateBlock(idx, { align: e.target.value })}>
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {b.type === 'list' && (
                    <div className="wp-block-body">
                      <label className="wp-check-sm" style={{ marginBottom: 6 }}>
                        <input type="checkbox" checked={Boolean(b.props?.ordered)} onChange={(e) => updateBlock(idx, { ordered: e.target.checked })} />
                        <span>Numbered list</span>
                      </label>
                      <textarea className="admin-input" rows={4} placeholder="One item per line…" value={b.props?.items || ''} onChange={(e) => updateBlock(idx, { items: e.target.value })} />
                    </div>
                  )}

                  {b.type === 'quote' && (
                    <div className="wp-block-body">
                      <textarea className="admin-input" rows={2} placeholder="Quote text…" value={b.props?.text || ''} onChange={(e) => updateBlock(idx, { text: e.target.value })} />
                      <input className="admin-input" style={{ marginTop: 6 }} placeholder="Author / Citation (optional)" value={b.props?.cite || ''} onChange={(e) => updateBlock(idx, { cite: e.target.value })} />
                    </div>
                  )}

                  {b.type === 'callout' && (
                    <div className="wp-block-body">
                      <div className="wp-inline-row" style={{ marginBottom: 6 }}>
                        <input className="admin-input" style={{ flex: 1 }} placeholder="Title" value={b.props?.title || ''} onChange={(e) => updateBlock(idx, { title: e.target.value })} />
                        <select className="admin-input" style={{ maxWidth: 130 }} value={b.props?.tone || 'info'} onChange={(e) => updateBlock(idx, { tone: e.target.value })}>
                          <option value="info">Info</option>
                          <option value="tip">Tip / Success</option>
                          <option value="warning">Warning</option>
                        </select>
                      </div>
                      <textarea className="admin-input" rows={2} placeholder="Callout message…" value={b.props?.text || ''} onChange={(e) => updateBlock(idx, { text: e.target.value })} />
                    </div>
                  )}

                  {b.type === 'faq' && (
                    <div className="wp-block-body" style={{ display: 'grid', gap: 10 }}>
                      {(Array.isArray(b.props?.items) ? b.props.items : []).map((qa, qIdx) => (
                        <div key={qIdx} style={{ padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc', display: 'grid', gap: 6 }}>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <input
                              className="admin-input"
                              style={{ flex: 1 }}
                              placeholder={`Question #${qIdx + 1}`}
                              value={qa.q || ''}
                              onChange={(e) => {
                                const items = [...(b.props?.items || [])]
                                items[qIdx] = { ...items[qIdx], q: e.target.value }
                                updateBlock(idx, { items })
                              }}
                            />
                            <button
                              type="button"
                              className="admin-btn-sm del"
                              onClick={() => {
                                const items = (b.props?.items || []).filter((_, j) => j !== qIdx)
                                updateBlock(idx, { items })
                              }}
                            >
                              ✕
                            </button>
                          </div>
                          <textarea
                            className="admin-input"
                            rows={2}
                            placeholder="Answer…"
                            value={qa.a || ''}
                            onChange={(e) => {
                              const items = [...(b.props?.items || [])]
                              items[qIdx] = { ...items[qIdx], a: e.target.value }
                              updateBlock(idx, { items })
                            }}
                          />
                        </div>
                      ))}
                      <button
                        type="button"
                        className="admin-btn-sm"
                        style={{ justifySelf: 'start' }}
                        onClick={() => {
                          const items = [...(b.props?.items || []), { q: '', a: '' }]
                          updateBlock(idx, { items })
                        }}
                      >
                        + Add Question
                      </button>
                    </div>
                  )}

                  {b.type === 'spacer' && (
                    <div className="wp-block-body">
                      <select className="admin-input" style={{ maxWidth: 160 }} value={b.props?.size || 'md'} onChange={(e) => updateBlock(idx, { size: e.target.value })}>
                        <option value="sm">Small (16px)</option>
                        <option value="md">Medium (32px)</option>
                        <option value="lg">Large (56px)</option>
                      </select>
                    </div>
                  )}

                  {b.type === 'divider' && <hr style={{ margin: '6px 0', borderColor: '#e5e7eb' }} />}
                </div>
              ))}
            </div>

            <div className="wp-add-block-bar">
              <span className="wp-add-label">+ Add Block:</span>
              {BLOCK_TYPES.map((t) => (
                <button key={t.type} type="button" className="wp-block-btn" onClick={() => addBlock(t.type)}>
                  <span>{t.icon}</span> {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right sidebar: Page settings */}
          <div className="admin-card wp-page-settings">
            <h3>Page Settings</h3>
            <div className="wp-field">
              <label>Status</label>
              <label className="wp-check">
                <input
                  type="checkbox"
                  checked={editing.isPublished}
                  onChange={(e) => setEditing((prev) => ({ ...prev, isPublished: e.target.checked }))}
                />
                <span>{editing.isPublished ? 'Published (visible on site)' : 'Draft (hidden)'}</span>
              </label>
            </div>
            <div className="wp-field">
              <label>Columns per Row</label>
              <select
                className="admin-input"
                value={editing.columns || 1}
                onChange={(e) => setEditing((prev) => ({ ...prev, columns: Number(e.target.value) || 1 }))}
              >
                <option value={1}>1 Column (Full width)</option>
                <option value={2}>2 Columns</option>
                <option value={3}>3 Columns</option>
                <option value={4}>4 Columns</option>
              </select>
            </div>
            <div className="wp-field">
              <label>URL Slug</label>
              <input
                className="admin-input"
                placeholder="about-us"
                value={editing.slug}
                onChange={(e) => {
                  setSlugTouched(true)
                  setEditing((prev) => ({ ...prev, slug: e.target.value }))
                }}
              />
            </div>
            <div className="wp-field">
              <label>SEO Meta Description</label>
              <textarea
                className="admin-input"
                rows={4}
                maxLength={500}
                placeholder="Short summary for search engines…"
                value={editing.metaDescription}
                onChange={(e) => setEditing((prev) => ({ ...prev, metaDescription: e.target.value }))}
              />
              <small style={{ color: '#6b7280' }}>{(editing.metaDescription || '').length}/500</small>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1>Pages ({pages.length})</h1>
          <p className="admin-subtitle">Create dynamic pages with content blocks, SEO metadata, and publish controls.</p>
        </div>
        <button type="button" className="btn-red" onClick={startNew}>+ Add New Page</button>
      </div>

      <div className="admin-card" style={{ padding: '12px 16px', marginBottom: 14 }}>
        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b', marginBottom: 8 }}>
          Storefront Pages (dynamic overrides for built-in routes)
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[
            { slug: 'about', label: 'About Us (Mission & Vision)', tpl: 'about' },
            { slug: 'careers', label: 'Careers', tpl: 'blank' },
            { slug: 'sell', label: 'Sell on Tricon', tpl: 'blank' },
            { slug: 'privacy', label: 'Privacy Policy', tpl: 'policy' },
            { slug: 'terms', label: 'Terms of Use', tpl: 'policy' },
            { slug: 'returns', label: 'Returns & Refunds', tpl: 'policy' },
            { slug: 'help', label: 'Help Center / FAQ', tpl: 'faq' },
            { slug: 'contact', label: 'Contact Us', tpl: 'blank' },
          ].map((sp) => {
            const existing = pages.find((p) => (p.slug || '').toLowerCase() === sp.slug)
            return (
              <button
                key={sp.slug}
                type="button"
                className="admin-btn-sm"
                onClick={() => {
                  if (existing) { startEdit(existing); return }
                  const tpl = PAGE_TEMPLATES.find((t) => t.id === sp.tpl) || PAGE_TEMPLATES[0]
                  setSlugTouched(true)
                  setEditing({
                    title: sp.label.replace(' (Mission & Vision)', ''),
                    slug: sp.slug,
                    metaDescription: tpl.metaDescription || '',
                    isPublished: true,
                    blocks: tpl.blocks.map((b) => ({ type: b.type, props: { ...b.props } })),
                  })
                }}
              >
                {existing ? `✎ ${sp.label}` : `+ Setup ${sp.label}`}
              </button>
            )
          })}
        </div>
      </div>

      <div className="admin-card">
        <div className="admin-card-header" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <input
            className="admin-input"
            style={{ maxWidth: 280 }}
            placeholder="Search pages…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 6 }}>
            {['all', 'published', 'draft'].map((f) => (
              <button
                key={f}
                type="button"
                className={`btn-outline${filter === f ? ' active' : ''}`}
                onClick={() => setFilter(f)}
              >
                {f[0].toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Slug</th>
                <th>Status</th>
                <th>Blocks</th>
                <th>Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '1.5rem', color: '#6b7280' }}>No pages found.</td></tr>
              ) : (
                paginate(filtered, page, 10).rows.map((p) => {
                  const blockCount = parseBlocks(p.contentJson).length
                  return (
                    <tr key={p.id}>
                      <td><b>{p.title}</b></td>
                      <td>
                        {p.isPublished ? (
                          <Link to={`/page/${p.slug}`} target="_blank">/page/{p.slug} ↗</Link>
                        ) : (
                          <code>/page/{p.slug}</code>
                        )}
                      </td>
                      <td>
                        <span className={`status-badge ${p.isPublished ? 'delivered' : 'pending'}`}>
                          {p.isPublished ? 'Published' : 'Draft'}
                        </span>
                      </td>
                      <td>{blockCount}</td>
                      <td>{formatDate(p.updatedAt)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {p.isPublished && (
                            <Link to={`/page/${p.slug}`} target="_blank" className="admin-btn-sm" style={{ textDecoration: 'none' }}>View ↗</Link>
                          )}
                          <button type="button" className="admin-btn-sm" onClick={() => startEdit(p)}>Edit</button>
                          <button
                            type="button"
                            className="admin-btn-sm"
                            onClick={async () => {
                              try {
                                await onUpdate(p.id, { id: p.id, title: p.title, slug: p.slug, metaDescription: p.metaDescription || '', isPublished: !p.isPublished, contentJson: p.contentJson || '[]' })
                                showSuccess?.(p.isPublished ? 'Moved to draft' : 'Page published')
                              } catch (e) { showError?.(e.message || 'Failed to update page') }
                            }}
                          >
                            {p.isPublished ? 'Unpublish' : 'Publish'}
                          </button>
                          <button type="button" className="admin-btn-sm" onClick={() => duplicatePage(p)}>Duplicate</button>
                          <button type="button" className="admin-btn-sm del" onClick={() => handleDelete(p)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        <GridPagination total={filtered.length} page={page} onPageChange={setPage} />
      </div>
    </div>
  )
}
