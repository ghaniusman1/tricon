import { useState } from 'react'
import { Link } from 'react-router-dom'

const BLOCK_TYPES = [
  { type: 'heading', label: 'Heading', icon: 'H' },
  { type: 'paragraph', label: 'Paragraph', icon: '¶' },
  { type: 'image', label: 'Image', icon: '🖼️' },
  { type: 'button', label: 'Button / CTA', icon: '🔘' },
  { type: 'list', label: 'List', icon: '•' },
  { type: 'quote', label: 'Quote', icon: '“”' },
  { type: 'callout', label: 'Callout Box', icon: '💡' },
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
    case 'button': return { label: 'Shop Now', url: '/products', style: 'primary', align: 'left' }
    case 'list': return { ordered: false, items: '' }
    case 'quote': return { text: '', cite: '' }
    case 'callout': return { title: 'Note', text: '', tone: 'info' }
    case 'spacer': return { size: 'md' }
    default: return {}
  }
}

function parseBlocks(json) {
  try {
    const parsed = JSON.parse(json || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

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

  const startNew = () => {
    setSlugTouched(false)
    setEditing({
      title: '',
      slug: '',
      metaDescription: '',
      isPublished: true,
      blocks: [
        { type: 'heading', props: { level: 'h2', text: 'Section Heading', align: 'left' } },
        { type: 'paragraph', props: { text: 'Start writing your page content here…', align: 'left' } },
      ],
    })
  }

  const startEdit = (p) => {
    setSlugTouched(true)
    setEditing({
      id: p.id,
      title: p.title || '',
      slug: p.slug || '',
      metaDescription: p.metaDescription || '',
      isPublished: Boolean(p.isPublished),
      blocks: parseBlocks(p.contentJson),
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
        contentJson: JSON.stringify(editing.blocks),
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
                      <input className="admin-input" placeholder="Image URL (https://…)" value={b.props?.url || ''} onChange={(e) => updateBlock(idx, { url: e.target.value })} />
                      <div className="wp-inline-row" style={{ marginTop: 6 }}>
                        <input className="admin-input" placeholder="Alt text" value={b.props?.alt || ''} onChange={(e) => updateBlock(idx, { alt: e.target.value })} />
                        <input className="admin-input" placeholder="Caption (optional)" value={b.props?.caption || ''} onChange={(e) => updateBlock(idx, { caption: e.target.value })} />
                      </div>
                      {b.props?.url && (
                        <img src={b.props.url} alt={b.props.alt || ''} style={{ marginTop: 8, maxHeight: 160, borderRadius: 8, objectFit: 'cover' }} />
                      )}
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
          <p className="admin-subtitle">Create WordPress-style dynamic pages with content blocks, SEO metadata, and publish controls.</p>
        </div>
        <button type="button" className="btn-red" onClick={startNew}>+ Add New Page</button>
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
                filtered.map((p) => {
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
                      <td>{p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn-link" onClick={() => startEdit(p)}>Edit</button>
                          <button type="button" className="btn-link" onClick={() => duplicatePage(p)}>Duplicate</button>
                          <button type="button" className="btn-link danger" onClick={() => handleDelete(p)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
