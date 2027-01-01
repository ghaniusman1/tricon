import { useEffect, useMemo, useState } from 'react'

const MENU_LOCATIONS = [
  { value: 'header', label: 'Header Navigation (Main)' },
  { value: 'footer', label: 'Footer Navigation (General)' },
  { value: 'footer-shop', label: 'Footer — Column 1 (Shop)' },
  { value: 'footer-service', label: 'Footer — Column 2 (Customer Service)' },
  { value: 'footer-about', label: 'Footer — Column 3 (About)' },
]

const DEFAULT_FOOTER_COLUMNS = [
  {
    location: 'footer-shop',
    name: 'Shop',
    badge: 'Footer Col 1',
    items: [
      { label: 'All products', url: '/products' },
      { label: 'SuperDeals', url: '/products?deal=1' },
      { label: 'Best sellers', url: '/products?sort=sold' },
      { label: 'New arrivals', url: '/products?sort=new' },
      { label: 'Free shipping', url: '/products?free=1' },
    ],
  },
  {
    location: 'footer-service',
    name: 'Customer Service',
    badge: 'Footer Col 2',
    items: [
      { label: 'Help center', url: '/help' },
      { label: 'Track order', url: '/track-order' },
      { label: 'Returns & refunds', url: '/returns' },
      { label: 'Open a dispute', url: '/dispute' },
      { label: 'Contact us', url: '/contact' },
    ],
  },
  {
    location: 'footer-about',
    name: 'About Tricon',
    badge: 'Footer Col 3',
    items: [
      { label: 'About us', url: '/about' },
      { label: 'Careers', url: '/careers' },
      { label: 'Sell on Tricon', url: '/sell' },
      { label: 'Privacy policy', url: '/privacy' },
      { label: 'Terms of use', url: '/terms' },
    ],
  },
]

const STORE_LINKS = [
  { label: 'Home', url: '/' },
  { label: 'All Products', url: '/products' },
  { label: 'SuperDeals', url: '/products?deal=1' },
  { label: 'Best Sellers', url: '/products?sort=sold' },
  { label: 'Free Shipping', url: '/products?free=1' },
  { label: 'New Arrivals', url: '/products?sort=new' },
  { label: 'Cart', url: '/cart' },
  { label: 'Wishlist', url: '/wishlist' },
  { label: 'My Orders', url: '/profile' },
  { label: 'Track Order', url: '/track-order' },
  { label: 'Help Center', url: '/help' },
  { label: 'Returns', url: '/returns' },
  { label: 'Contact Us', url: '/contact' },
]

function parseItems(json) {
  try {
    const parsed = JSON.parse(json || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.map((it, idx) => ({
      label: it.label || '',
      url: it.url || '/',
      sortOrder: typeof it.sortOrder === 'number' ? it.sortOrder : idx,
      newTab: Boolean(it.newTab),
      children: Array.isArray(it.children)
        ? it.children.map((ch, cidx) => ({
            label: ch.label || '',
            url: ch.url || '/',
            sortOrder: typeof ch.sortOrder === 'number' ? ch.sortOrder : cidx,
            newTab: Boolean(ch.newTab),
          }))
        : [],
    }))
  } catch {
    return []
  }
}

function serializeItems(items) {
  return JSON.stringify(
    items.map((it, idx) => ({
      label: (it.label || '').trim(),
      url: (it.url || '/').trim(),
      sortOrder: idx,
      newTab: Boolean(it.newTab),
      children: (it.children || []).map((ch, cidx) => ({
        label: (ch.label || '').trim(),
        url: (ch.url || '/').trim(),
        sortOrder: cidx,
        newTab: Boolean(ch.newTab),
      })),
    })),
    null,
    2
  )
}

export default function MenuManager({
  menus = [],
  pages = [],
  categories = [],
  onCreate,
  onUpdate,
  onDelete,
  showSuccess,
  showError,
}) {
  const [selectedId, setSelectedId] = useState(menus[0]?.id ?? 'new')
  const selectedMenu = useMemo(
    () => (selectedId === 'new' ? null : menus.find((m) => m.id === selectedId) || menus[0] || null),
    [menus, selectedId]
  )

  const [name, setName] = useState(selectedMenu?.name || '')
  const [location, setLocation] = useState(selectedMenu?.location || 'header')
  const [isActive, setIsActive] = useState(selectedMenu ? Boolean(selectedMenu.isActive) : true)
  const [items, setItems] = useState(() => parseItems(selectedMenu?.itemsJson))
  const [saving, setSaving] = useState(false)
  const [showJson, setShowJson] = useState(false)
  const [rawJson, setRawJson] = useState('')

  // Quick-add state
  const [customLabel, setCustomLabel] = useState('')
  const [customUrl, setCustomUrl] = useState('')
  const [pickedPage, setPickedPage] = useState('')
  const [pickedStore, setPickedStore] = useState('')
  const [pickedCat, setPickedCat] = useState('')

  // Sub-item add state
  const [subTargetIdx, setSubTargetIdx] = useState(null)
  const [subLabel, setSubLabel] = useState('')
  const [subUrl, setSubUrl] = useState('')

  useEffect(() => {
    if (selectedId === 'new' && menus.length > 0 && !name && items.length === 0) {
      const first = menus[0]
      setSelectedId(first.id)
      setName(first.name || '')
      setLocation(first.location || 'header')
      setIsActive(Boolean(first.isActive))
      setItems(parseItems(first.itemsJson))
    }
  }, [menus])

  const loadTemplateColumn = (tpl) => {
    setSelectedId('new')
    setName(tpl.name)
    setLocation(tpl.location)
    setIsActive(true)
    setItems(
      tpl.items.map((it, idx) => ({
        label: it.label,
        url: it.url,
        sortOrder: idx,
        newTab: false,
        children: [],
      }))
    )
    setShowJson(false)
    setSubTargetIdx(null)
  }

  const loadIntoEditor = (menu) => {
    if (!menu) {
      setSelectedId('new')
      setName('')
      setLocation('header')
      setIsActive(true)
      setItems([])
      setShowJson(false)
      setSubTargetIdx(null)
      return
    }
    setSelectedId(menu.id)
    setName(menu.name || '')
    setLocation(menu.location || 'header')
    setIsActive(Boolean(menu.isActive))
    setItems(parseItems(menu.itemsJson))
    setShowJson(false)
    setSubTargetIdx(null)
  }

  const addItem = (label, url) => {
    const l = (label || '').trim()
    const u = (url || '').trim()
    if (!l || !u) {
      showError?.('Label and URL are required')
      return
    }
    setItems((prev) => [...prev, { label: l, url: u, sortOrder: prev.length, newTab: false, children: [] }])
  }

  const updateItem = (idx, patch) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
  }

  const removeItem = (idx) => {
    setItems((prev) => prev.filter((_, i) => i !== idx))
    if (subTargetIdx === idx) setSubTargetIdx(null)
  }

  const moveItem = (idx, dir) => {
    setItems((prev) => {
      const next = [...prev]
      const target = idx + dir
      if (target < 0 || target >= next.length) return prev
      ;[next[idx], next[target]] = [next[target], next[idx]]
      return next
    })
  }

  const addChild = (parentIdx) => {
    const l = subLabel.trim()
    const u = subUrl.trim()
    if (!l || !u) {
      showError?.('Sub-item label and URL are required')
      return
    }
    setItems((prev) =>
      prev.map((it, i) =>
        i === parentIdx
          ? {
              ...it,
              children: [...(it.children || []), { label: l, url: u, sortOrder: (it.children || []).length, newTab: false }],
            }
          : it
      )
    )
    setSubLabel('')
    setSubUrl('')
    setSubTargetIdx(null)
  }

  const updateChild = (parentIdx, childIdx, patch) => {
    setItems((prev) =>
      prev.map((it, i) =>
        i === parentIdx
          ? {
              ...it,
              children: (it.children || []).map((ch, ci) => (ci === childIdx ? { ...ch, ...patch } : ch)),
            }
          : it
      )
    )
  }

  const removeChild = (parentIdx, childIdx) => {
    setItems((prev) =>
      prev.map((it, i) =>
        i === parentIdx
          ? { ...it, children: (it.children || []).filter((_, ci) => ci !== childIdx) }
          : it
      )
    )
  }

  const moveChild = (parentIdx, childIdx, dir) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== parentIdx) return it
        const ch = [...(it.children || [])]
        const target = childIdx + dir
        if (target < 0 || target >= ch.length) return it
        ;[ch[childIdx], ch[target]] = [ch[target], ch[childIdx]]
        return { ...it, children: ch }
      })
    )
  }

  const toggleJson = () => {
    if (!showJson) {
      setRawJson(serializeItems(items))
      setShowJson(true)
    } else {
      try {
        const parsed = parseItems(rawJson)
        setItems(parsed)
        setShowJson(false)
      } catch {
        showError?.('Invalid JSON format')
      }
    }
  }

  const handleSave = async () => {
    if (!name.trim()) return showError?.('Menu name is required')
    if (!location.trim()) return showError?.('Menu location is required')
    let itemsJson
    if (showJson) {
      try {
        JSON.parse(rawJson)
        itemsJson = rawJson
      } catch {
        return showError?.('Invalid JSON in menu items')
      }
    } else {
      itemsJson = serializeItems(items)
    }

    setSaving(true)
    try {
      const payload = { name: name.trim(), location: location.trim().toLowerCase(), isActive, itemsJson }
      if (selectedId === 'new' || !selectedMenu) {
        const created = await onCreate(payload)
        if (created?.id) setSelectedId(created.id)
        showSuccess?.('Menu created')
      } else {
        await onUpdate(selectedMenu.id, { ...selectedMenu, ...payload })
        showSuccess?.('Menu saved')
      }
    } catch (e) {
      showError?.(e.message || 'Failed to save menu')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedMenu) return
    if (!window.confirm(`Delete menu "${selectedMenu.name}"?`)) return
    try {
      await onDelete(selectedMenu.id)
      showSuccess?.('Menu deleted')
      loadIntoEditor(null)
    } catch (e) {
      showError?.(e.message || 'Failed to delete menu')
    }
  }

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1>Navigation Menus</h1>
          <p className="admin-subtitle">Build WordPress-style header &amp; footer menus with pages, categories, custom links, and dropdown sub-menus.</p>
        </div>
        <button type="button" className="btn-red" onClick={() => loadIntoEditor(null)}>+ Create New Menu</button>
      </div>

      {/* Menu selector bar */}
      <div className="wp-menu-tabs">
        {menus.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`wp-menu-tab${selectedMenu?.id === m.id && selectedId !== 'new' ? ' active' : ''}`}
            onClick={() => loadIntoEditor(m)}
          >
            <span>{m.name}</span>
            <small>{MENU_LOCATIONS.find((l) => l.value === m.location)?.label || m.location}</small>
            {!m.isActive && <em className="wp-badge-muted">Inactive</em>}
          </button>
        ))}
        {DEFAULT_FOOTER_COLUMNS.filter((col) => !menus.some((m) => m.location === col.location)).map((col) => (
          <button
            key={col.location}
            type="button"
            className={`wp-menu-tab${selectedId === 'new' && location === col.location ? ' active' : ''}`}
            style={{ borderStyle: 'dashed' }}
            onClick={() => loadTemplateColumn(col)}
            title={`Create and customize ${col.badge}: ${col.name}`}
          >
            <span>+ {col.name}</span>
            <small>{col.badge} (Default — click to edit)</small>
          </button>
        ))}
        {selectedId === 'new' && !DEFAULT_FOOTER_COLUMNS.some((c) => c.location === location) && (
          <button type="button" className="wp-menu-tab active">+ New Menu</button>
        )}
      </div>

      <div className="wp-menu-grid">
        {/* Left column: Quick-add sources */}
        <div className="wp-menu-sources">
          <div className="admin-card wp-box">
            <h4>Add Dynamic Page</h4>
            <select className="admin-input" value={pickedPage} onChange={(e) => setPickedPage(e.target.value)}>
              <option value="">Select a CMS page…</option>
              {pages.map((p) => (
                <option key={p.id} value={p.slug}>{p.title} {p.isPublished ? '' : '(Draft)'}</option>
              ))}
            </select>
            <button
              type="button"
              className="btn-outline"
              disabled={!pickedPage}
              onClick={() => {
                const pg = pages.find((p) => p.slug === pickedPage)
                if (pg) { addItem(pg.title, `/page/${pg.slug}`); setPickedPage('') }
              }}
            >
              Add to Menu
            </button>
          </div>

          <div className="admin-card wp-box">
            <h4>Add Store Link</h4>
            <select className="admin-input" value={pickedStore} onChange={(e) => setPickedStore(e.target.value)}>
              <option value="">Select a store link…</option>
              {STORE_LINKS.map((s) => (
                <option key={s.url} value={s.url}>{s.label}</option>
              ))}
            </select>
            <button
              type="button"
              className="btn-outline"
              disabled={!pickedStore}
              onClick={() => {
                const s = STORE_LINKS.find((x) => x.url === pickedStore)
                if (s) { addItem(s.label, s.url); setPickedStore('') }
              }}
            >
              Add to Menu
            </button>
          </div>

          <div className="admin-card wp-box">
            <h4>Add Category</h4>
            <select className="admin-input" value={pickedCat} onChange={(e) => setPickedCat(e.target.value)}>
              <option value="">Select a category…</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
            <button
              type="button"
              className="btn-outline"
              disabled={!pickedCat}
              onClick={() => {
                const c = categories.find((x) => x.slug === pickedCat)
                if (c) { addItem(c.name, `/products?cat=${c.slug}`); setPickedCat('') }
              }}
            >
              Add to Menu
            </button>
          </div>

          <div className="admin-card wp-box">
            <h4>Add Custom Link</h4>
            <input
              className="admin-input"
              placeholder="Label (e.g. Sale)"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
            />
            <input
              className="admin-input"
              placeholder="URL (e.g. /page/about or https://…)"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
            />
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                addItem(customLabel, customUrl)
                setCustomLabel('')
                setCustomUrl('')
              }}
            >
              Add to Menu
            </button>
          </div>
        </div>

        {/* Right column: Menu structure editor */}
        <div className="admin-card wp-menu-editor">
          <div className="wp-menu-meta">
            <div className="wp-field">
              <label>Menu Name</label>
              <input className="admin-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Main Header Menu" />
            </div>
            <div className="wp-field">
              <label>Display Location</label>
              <select
                className="admin-input"
                value={location}
                onChange={(e) => {
                  const nextLoc = e.target.value
                  const existing = menus.find((m) => m.location === nextLoc)
                  if (existing) {
                    loadIntoEditor(existing)
                  } else {
                    const meta = MENU_LOCATIONS.find((l) => l.value === nextLoc)
                    setSelectedId('new')
                    setLocation(nextLoc)
                    setName(meta ? meta.label.replace(/^Footer — /, '').replace(/\s*\(.*\)$/, '') : nextLoc)
                    setIsActive(true)
                    setItems([])
                    setRawJson('[]')
                    setShowJson(false)
                    setSubTargetIdx(null)
                  }
                }}
              >
                {MENU_LOCATIONS.map((loc) => (
                  <option key={loc.value} value={loc.value}>{loc.label}</option>
                ))}
              </select>
            </div>
            <label className="wp-check">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              <span>Active</span>
            </label>
          </div>

          <div className="wp-menu-structure-head">
            <h3>Menu Structure ({items.length} items)</h3>
            <button type="button" className="btn-link" onClick={toggleJson}>
              {showJson ? 'Visual Editor' : 'Edit Raw JSON'}
            </button>
          </div>

          {showJson ? (
            <textarea
              className="admin-input wp-json-area"
              rows={14}
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
            />
          ) : items.length === 0 ? (
            <div className="wp-empty">No menu items yet. Add pages, store links, categories, or custom links from the left panel.</div>
          ) : (
            <div className="wp-item-list">
              {items.map((it, idx) => (
                <div key={idx} className="wp-menu-item-card">
                  <div className="wp-menu-item-row">
                    <div className="wp-item-inputs">
                      <input
                        className="admin-input"
                        value={it.label}
                        placeholder="Label"
                        onChange={(e) => updateItem(idx, { label: e.target.value })}
                      />
                      <input
                        className="admin-input"
                        value={it.url}
                        placeholder="/url"
                        onChange={(e) => updateItem(idx, { url: e.target.value })}
                      />
                    </div>
                    <div className="wp-item-actions">
                      <label className="wp-check-sm" title="Open in new tab">
                        <input
                          type="checkbox"
                          checked={Boolean(it.newTab)}
                          onChange={(e) => updateItem(idx, { newTab: e.target.checked })}
                        />
                        <span>↗</span>
                      </label>
                      <button type="button" className="btn-icon" onClick={() => moveItem(idx, -1)} disabled={idx === 0} title="Move up">↑</button>
                      <button type="button" className="btn-icon" onClick={() => moveItem(idx, 1)} disabled={idx === items.length - 1} title="Move down">↓</button>
                      <button type="button" className="btn-icon" onClick={() => setSubTargetIdx(subTargetIdx === idx ? null : idx)} title="Add dropdown sub-item">+ Sub</button>
                      <button type="button" className="btn-icon danger" onClick={() => removeItem(idx)} title="Remove">✕</button>
                    </div>
                  </div>

                  {/* Nested children (dropdown submenu) */}
                  {(it.children || []).length > 0 && (
                    <div className="wp-sub-list">
                      {it.children.map((ch, cidx) => (
                        <div key={cidx} className="wp-sub-row">
                          <span className="wp-sub-branch">↳</span>
                          <input
                            className="admin-input"
                            value={ch.label}
                            placeholder="Sub-item label"
                            onChange={(e) => updateChild(idx, cidx, { label: e.target.value })}
                          />
                          <input
                            className="admin-input"
                            value={ch.url}
                            placeholder="/url"
                            onChange={(e) => updateChild(idx, cidx, { url: e.target.value })}
                          />
                          <button type="button" className="btn-icon" onClick={() => moveChild(idx, cidx, -1)} disabled={cidx === 0} title="Move up">↑</button>
                          <button type="button" className="btn-icon" onClick={() => moveChild(idx, cidx, 1)} disabled={cidx === it.children.length - 1} title="Move down">↓</button>
                          <button type="button" className="btn-icon danger" onClick={() => removeChild(idx, cidx)} title="Remove">✕</button>
                        </div>
                      ))}
                    </div>
                  )}

                  {subTargetIdx === idx && (
                    <div className="wp-sub-add">
                      <input
                        className="admin-input"
                        placeholder="Sub-item label"
                        value={subLabel}
                        onChange={(e) => setSubLabel(e.target.value)}
                      />
                      <input
                        className="admin-input"
                        placeholder="Sub-item URL"
                        value={subUrl}
                        onChange={(e) => setSubUrl(e.target.value)}
                      />
                      <button type="button" className="btn-outline" onClick={() => addChild(idx)}>Add</button>
                      <button type="button" className="btn-link" onClick={() => setSubTargetIdx(null)}>Cancel</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="wp-menu-footer">
            {selectedMenu && selectedId !== 'new' && (
              <button type="button" className="btn-link danger" onClick={handleDelete}>Delete Menu</button>
            )}
            <button type="button" className="btn-red" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save Menu'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
