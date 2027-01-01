import { useEffect, useState } from 'react'
import { getServerConfig, updateServerConfig, uploadAdminImage } from '../api/index.js'
import { resolveSocialIconClass } from '../utils/socialIcons.js'

const GROUPS = [
  {
    id: 'branding',
    title: 'Branding & Logo',
    icon: '🎨',
    description: 'Store name, logo text or image, tagline, and copyright notice.',
    fields: [
      { key: 'site.title', label: 'Site Title', placeholder: 'Tricon' },
      { key: 'site.logo', label: 'Logo Text', placeholder: 'tricon.' },
      { key: 'site.logo_url', label: 'Logo Image (URL or Upload)', type: 'image', placeholder: 'https://example.com/logo.png', helper: 'Displays an image logo in the header and footer instead of logo text.' },
      { key: 'site.favicon_url', label: 'Favicon (URL or Upload)', type: 'image', placeholder: 'https://example.com/favicon.png', helper: 'Custom browser tab icon (.png, .jpg, .webp upload or .ico/.svg URL).' },
      { key: 'site.tagline', label: 'Tagline', placeholder: 'Smarter shopping, better living.' },
      { key: 'site.description', label: 'Footer Description', type: 'textarea', placeholder: 'Short description shown in the footer.' },
      { key: 'site.copyright', label: 'Copyright Text', placeholder: '© {year} Tricon. All rights reserved.', helper: 'Use {year} for the current year.' },
      { key: 'footer.designed_by', label: 'Designed & Developed By Text', placeholder: 'Designed & Developed by Tricon', helper: 'Optional credit text shown in the footer bottom bar. Leave blank to hide.' },
      { key: 'footer.designed_by_url', label: 'Designed & Developed By URL (optional)', placeholder: 'https://example.com', helper: 'Optional link for the credit text.' },
    ],
  },
  {
    id: 'header_footer',
    title: 'Header & Footer',
    icon: '🧭',
    description: 'Top announcement bar, newsletter prompt, and accepted payment badges.',
    fields: [
      { key: 'topbar.text', label: 'Top Bar Announcement', placeholder: 'Free shipping on orders over US $10 · 30-day easy returns', helper: 'Leave blank to use the automatic free-shipping message.' },
      { key: 'newsletter.placeholder', label: 'Footer Newsletter Placeholder', placeholder: 'Enter your email for deals' },
      { key: 'footer.payments', label: 'Payment Badges (comma-separated)', placeholder: 'VISA, MC, PayPal, COD' },
    ],
  },
  {
    id: 'contact',
    title: 'Contact & Support',
    icon: '📞',
    description: 'Customer service email, phone number, and store address.',
    fields: [
      { key: 'contact.email', label: 'Support Email', placeholder: 'support@tricon.com' },
      { key: 'contact.phone', label: 'Support Phone', placeholder: '+1 (555) 123-4567' },
      { key: 'contact.address', label: 'Store Address', placeholder: '123 Commerce Street, City' },
    ],
  },
  {
    id: 'shipping',
    title: 'Shipping & Returns',
    icon: '🚚',
    description: 'Control shipping thresholds, flat rate, and return policy window.',
    fields: [
      { key: 'shipping.free_threshold', label: 'Free Shipping Threshold ($)', type: 'number', placeholder: '10' },
      { key: 'shipping.flat_rate', label: 'Flat Shipping Rate ($)', type: 'number', placeholder: '5.99' },
      { key: 'shipping.return_days', label: 'Return Window (days)', type: 'number', placeholder: '30' },
      { key: 'shipping.couriers', label: 'Shipping Couriers (comma-separated)', placeholder: 'UPS, USPS, FedEx, DHL, Amazon Logistics, OnTrac', helper: 'Couriers available when updating order status or creating shipments.' },
      { key: 'tax.enabled', label: 'Enable Sales Tax at Checkout', type: 'boolean', helper: 'Automatically calculate sales tax on orders.' },
      { key: 'tax.rate', label: 'Sales Tax Rate (%)', type: 'number', placeholder: '0', helper: 'Percentage applied to discounted subtotal when tax is enabled.' },
      { key: 'catalog.show_stock', label: 'Show Available Stock Quantity on Product Pages', type: 'boolean', helper: 'Displays live available stock count on product detail pages.' },
      { key: 'checkout.allow_guest', label: 'Allow Guest Checkout (without login)', type: 'boolean', helper: 'When enabled, customers can use the cart and place orders without signing in.' },
    ],
  },
  {
    id: 'images',
    title: 'Predefined Image Sizes',
    icon: '🖼️',
    description: 'Recommended dimensions and optional strict upload validation for product & category images.',
    fields: [
      { key: 'images.recommended_width', label: 'Recommended Width (px)', type: 'number', placeholder: '800' },
      { key: 'images.recommended_height', label: 'Recommended Height (px)', type: 'number', placeholder: '800' },
      { key: 'images.strict_validation', label: 'Enforce Minimum Dimensions on Upload', type: 'boolean', helper: 'When enabled, rejects uploaded images smaller than the predefined width/height.' },
    ],
  },
  {
    id: 'social',
    title: 'Social Media',
    icon: '🌐',
    description: 'Dynamically add any social media accounts with automatic Font Awesome icons.',
    fields: [
      { key: 'social.accounts_json', label: 'Social Media Accounts', type: 'social_accounts', helper: 'Add any social platform (Facebook, Instagram, TikTok, X, YouTube, LinkedIn, WhatsApp, etc.). Font Awesome icons are matched automatically or can be customized.' },
    ],
  },
  {
    id: 'invoice',
    title: 'Invoice & Packing Slip',
    icon: '🧾',
    description: 'Configure company details, logo, tax ID, QR code, and footer notes on printed invoices and packing slips.',
    fields: [
      { key: 'invoice.company_name', label: 'Company / Store Name on Invoice', placeholder: 'Tricon Traders' },
      { key: 'invoice.logo_url', label: 'Invoice Logo (URL or Upload)', type: 'image', placeholder: 'https://example.com/logo.png', helper: 'Optional logo displayed on printed invoices. Falls back to Site Logo if blank.' },
      { key: 'invoice.company_address', label: 'Company Address', type: 'textarea', placeholder: '123 Commerce Street, New York, NY 10001' },
      { key: 'invoice.company_phone', label: 'Invoice Phone', placeholder: '+1 (555) 123-4567' },
      { key: 'invoice.company_email', label: 'Invoice Email', placeholder: 'billing@tricon.com' },
      { key: 'invoice.tax_id', label: 'Tax / EIN / Registration ID (optional)', placeholder: 'EIN: 12-3456789' },
      { key: 'invoice.prefix', label: 'Invoice Number Prefix', placeholder: 'INV-' },
      { key: 'invoice.show_qr', label: 'Show Order QR Code on Invoice & Packing Slip', type: 'boolean', helper: 'Displays a scannable QR code linking directly to the order tracking details.' },
      { key: 'invoice.footer_note', label: 'Invoice Footer / Computerized Slip Note', type: 'textarea', placeholder: 'This is a computer-generated invoice and does not require a physical signature or stamp.' },
      { key: 'invoice.thank_you', label: 'Thank You Line', placeholder: 'Thank you for shopping with us!' },
    ],
  },
  {
    id: 'session_time',
    title: 'Session & Time Settings',
    icon: '⏱️',
    description: 'Configure login session timeout, store timezone, and date display format.',
    fields: [
      { key: 'auth.session_timeout_minutes', label: 'Session Timeout (minutes)', type: 'number', placeholder: '60', helper: 'Duration before an authenticated session expires (default: 60 minutes = 1 hour; min 5, max 43200). Applies on next login.' },
      { key: 'site.timezone', label: 'Store Timezone', placeholder: 'America/New_York', helper: 'IANA timezone for US store operations (e.g. America/New_York, America/Chicago, America/Los_Angeles).' },
      { key: 'site.date_format', label: 'Date Format', placeholder: 'MM/DD/YYYY', helper: 'Display format for dates (e.g. MM/DD/YYYY).' },
    ],
  },
]

const KNOWN_KEYS = new Set([
  ...GROUPS.flatMap((g) => g.fields.map((f) => f.key)),
  'shipping.zones_json',
])

export default function SettingsManager({
  settings = {},
  loading = false,
  onSaveBulk,
  onNavigateTab,
  showSuccess,
  showError,
}) {
  const [draft, setDraft] = useState({})
  const [activeGroup, setActiveGroup] = useState('branding')
  const [saving, setSaving] = useState(false)
  const [newKey, setNewKey] = useState('')
  const [newVal, setNewVal] = useState('')
  const [srv, setSrv] = useState(null)
  const [srvLoading, setSrvLoading] = useState(false)
  const [srvSaving, setSrvSaving] = useState(false)
  const [uploadingKey, setUploadingKey] = useState('')

  const handleImageUpload = async (key, e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadingKey(key)
    try {
      const res = await uploadAdminImage(file)
      if (res?.url) {
        setField(key, res.url)
        showSuccess?.('Image uploaded. Click Save Settings to apply.')
      }
    } catch (err) {
      showError?.(err.message || 'Image upload failed')
    } finally {
      setUploadingKey('')
    }
  }

  useEffect(() => {
    setDraft({ ...(settings || {}) })
  }, [settings])

  useEffect(() => {
    if (activeGroup !== 'integrations' || srv !== null) return
    setSrvLoading(true)
    getServerConfig()
      .then((res) => setSrv(res || {}))
      .catch((e) => showError?.(e.message || 'Failed to load server config'))
      .finally(() => setSrvLoading(false))
  }, [activeGroup])

  const saveServerConfig = async () => {
    if (!srv) return
    setSrvSaving(true)
    try {
      await updateServerConfig({
        ...srv,
        smtpPort: Number(srv.smtpPort || 587),
      })
      const refreshed = await getServerConfig()
      setSrv(refreshed || {})
      showSuccess?.('appsettings.json updated on disk')
    } catch (e) {
      showError?.(e.message || 'Failed to save appsettings.json')
    } finally {
      setSrvSaving(false)
    }
  }

  const setField = (key, value) => setDraft((prev) => ({ ...prev, [key]: value }))

  const handleSave = async () => {
    setSaving(true)
    try {
      const payload = {}
      for (const [k, v] of Object.entries(draft)) {
        if (k && k.trim()) payload[k.trim()] = v == null ? '' : String(v)
      }
      await onSaveBulk(payload)
      showSuccess?.('Website settings saved')
    } catch (e) {
      showError?.(e.message || 'Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  const addCustomSetting = () => {
    const k = newKey.trim().toLowerCase()
    if (!k) return showError?.('Setting key is required')
    if (!/^[a-z][a-z0-9._-]*$/.test(k)) {
      return showError?.('Key must start with a letter and use lowercase letters, numbers, dots, dashes, or underscores.')
    }
    setField(k, newVal)
    setNewKey('')
    setNewVal('')
  }

  const customEntries = Object.entries(draft).filter(([k]) => !KNOWN_KEYS.has(k))
  const currentGroup = GROUPS.find((g) => g.id === activeGroup)

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>Site Customizer &amp; Settings</h1>
          <p className="admin-subtitle">Edit your store logo, branding, footer, announcements, contact info, shipping, and social links.</p>
        </div>
        <button type="button" className="btn-red" onClick={handleSave} disabled={saving || loading}>
          {saving ? 'Saving…' : 'Save All Changes'}
        </button>
      </div>

      {/* Shortcut cards to Menus & Pages */}
      {onNavigateTab && (
        <div className="wp-menu-tabs">
          <button type="button" className="wp-menu-tab" onClick={() => onNavigateTab('menus')}>🧭 Edit Header &amp; Footer Menus →</button>
          <button type="button" className="wp-menu-tab" onClick={() => onNavigateTab('pages')}>📄 Edit Dynamic Pages →</button>
          <button type="button" className="wp-menu-tab" onClick={() => onNavigateTab('banners')}>🖼️ Edit Homepage Banners →</button>
        </div>
      )}

      {loading ? (
        <div className="admin-card" style={{ padding: '1.5rem' }}>Loading settings…</div>
      ) : (
        <div className="wp-menu-grid">
          <div className="wp-menu-sources">
            {GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`wp-menu-tab${activeGroup === g.id ? ' active' : ''}`}
                style={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => setActiveGroup(g.id)}
              >
                <span>{g.icon}</span>
                <span>{g.title}</span>
              </button>
            ))}
            <button
              type="button"
              className={`wp-menu-tab${activeGroup === 'integrations' ? ' active' : ''}`}
              style={{ width: '100%', justifyContent: 'flex-start' }}
              onClick={() => setActiveGroup('integrations')}
            >
              <span>💳</span>
              <span>Stripe &amp; Email (appsettings)</span>
            </button>
            <button
              type="button"
              className={`wp-menu-tab${activeGroup === 'advanced' ? ' active' : ''}`}
              style={{ width: '100%', justifyContent: 'flex-start' }}
              onClick={() => setActiveGroup('advanced')}
            >
              <span>⚙️</span>
              <span>Advanced / Custom ({customEntries.length})</span>
            </button>
          </div>

          <div className="admin-card wp-menu-editor">
            {activeGroup === 'integrations' ? (
              <>
                <div>
                  <h3 style={{ margin: '0 0 4px' }}>💳 Stripe &amp; Email Configuration (appsettings.json)</h3>
                  <p style={{ margin: 0, color: '#6b7280', fontSize: '0.9rem' }}>Edit Stripe keys, Email provider (SMTP / Resend), and Frontend URL. Saving writes directly to <code>appsettings.json</code>.</p>
                </div>

                {srvLoading || !srv ? (
                  <p>Loading server configuration…</p>
                ) : (
                  <>
                    <div className="admin-form-section">
                      <div className="admin-form-section-title">Stripe Payments</div>
                      <div className="wp-field">
                        <label>Publishable Key</label>
                        <input className="admin-input" placeholder="pk_test_..." value={srv.stripePublishableKey || ''} onChange={(e) => setSrv({ ...srv, stripePublishableKey: e.target.value })} />
                      </div>
                      <div className="admin-form-row">
                        <div className="wp-field">
                          <label>Secret Key {srv.hasStripeSecretKey && <small style={{ color: '#059669' }}>(configured)</small>}</label>
                          <input className="admin-input" type="password" placeholder="sk_test_... (leave masked to keep)" value={srv.stripeSecretKey || ''} onChange={(e) => setSrv({ ...srv, stripeSecretKey: e.target.value })} />
                        </div>
                        <div className="wp-field">
                          <label>Webhook Secret {srv.hasStripeWebhookSecret && <small style={{ color: '#059669' }}>(configured)</small>}</label>
                          <input className="admin-input" type="password" placeholder="whsec_... (leave masked to keep)" value={srv.stripeWebhookSecret || ''} onChange={(e) => setSrv({ ...srv, stripeWebhookSecret: e.target.value })} />
                        </div>
                      </div>
                    </div>

                    <div className="admin-form-section">
                      <div className="admin-form-section-title">Email Provider &amp; Templates</div>
                      <div className="admin-form-row">
                        <div className="wp-field">
                          <label>Email Provider</label>
                          <select className="admin-input" value={srv.emailProvider || 'Resend'} onChange={(e) => setSrv({ ...srv, emailProvider: e.target.value })}>
                            <option value="Smtp">SMTP</option>
                            <option value="Resend">Resend API</option>
                          </select>
                        </div>
                        <div className="wp-field">
                          <label>Frontend URL (used in email links)</label>
                          <input className="admin-input" placeholder="http://localhost:5173" value={srv.frontendUrl || ''} onChange={(e) => setSrv({ ...srv, frontendUrl: e.target.value })} />
                        </div>
                      </div>
                      <div className="admin-form-row">
                        <div className="wp-field">
                          <label>From Name</label>
                          <input className="admin-input" placeholder="Tricon" value={srv.resendFromName || ''} onChange={(e) => setSrv({ ...srv, resendFromName: e.target.value })} />
                        </div>
                        <div className="wp-field">
                          <label>From Email</label>
                          <input className="admin-input" type="email" placeholder="noreply@tricon.com" value={srv.resendFromEmail || ''} onChange={(e) => setSrv({ ...srv, resendFromEmail: e.target.value })} />
                        </div>
                      </div>

                      {srv.emailProvider === 'Resend' ? (
                        <div className="wp-field">
                          <label>Resend API Key {srv.hasResendApiKey && <small style={{ color: '#059669' }}>(configured)</small>}</label>
                          <input className="admin-input" type="password" placeholder="re_..." value={srv.resendApiKey || ''} onChange={(e) => setSrv({ ...srv, resendApiKey: e.target.value })} />
                        </div>
                      ) : (
                        <>
                          <div className="admin-form-row">
                            <div className="wp-field">
                              <label>SMTP Host</label>
                              <input className="admin-input" placeholder="smtp.gmail.com" value={srv.smtpHost || ''} onChange={(e) => setSrv({ ...srv, smtpHost: e.target.value })} />
                            </div>
                            <div className="wp-field">
                              <label>SMTP Port</label>
                              <input className="admin-input" type="number" placeholder="587" value={srv.smtpPort ?? 587} onChange={(e) => setSrv({ ...srv, smtpPort: e.target.value })} />
                            </div>
                          </div>
                          <div className="admin-form-row">
                            <div className="wp-field">
                              <label>SMTP Username</label>
                              <input className="admin-input" placeholder="user@gmail.com" value={srv.smtpUserName || ''} onChange={(e) => setSrv({ ...srv, smtpUserName: e.target.value })} />
                            </div>
                            <div className="wp-field">
                              <label>SMTP Password {srv.hasSmtpPassword && <small style={{ color: '#059669' }}>(configured)</small>}</label>
                              <input className="admin-input" type="password" placeholder="App password" value={srv.smtpPassword || ''} onChange={(e) => setSrv({ ...srv, smtpPassword: e.target.value })} />
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                            <label className="wp-check"><input type="checkbox" checked={Boolean(srv.smtpUseStartTls)} onChange={(e) => setSrv({ ...srv, smtpUseStartTls: e.target.checked })} /><span>Use STARTTLS</span></label>
                            <label className="wp-check"><input type="checkbox" checked={Boolean(srv.smtpUseSsl)} onChange={(e) => setSrv({ ...srv, smtpUseSsl: e.target.checked })} /><span>Use SSL</span></label>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="wp-menu-footer">
                      <button type="button" className="btn-red" onClick={saveServerConfig} disabled={srvSaving}>
                        {srvSaving ? 'Updating appsettings.json…' : 'Save Stripe & Email Config'}
                      </button>
                    </div>
                  </>
                )}
              </>
            ) : currentGroup ? (
              <>
                <div>
                  <h3 style={{ margin: '0 0 4px' }}>{currentGroup.icon} {currentGroup.title}</h3>
                  <p style={{ margin: 0, color: '#6b7280', fontSize: '0.9rem' }}>{currentGroup.description}</p>
                </div>

                {currentGroup.fields.map((f) => (
                  <div className="wp-field" key={f.key}>
                    <label>{f.label} <code style={{ fontWeight: 400, color: '#9ca3af', fontSize: '0.75rem' }}>{f.key}</code></label>
                    {f.type === 'textarea' ? (
                      <textarea
                        className="admin-input"
                        rows={3}
                        placeholder={f.placeholder}
                        value={draft[f.key] ?? ''}
                        onChange={(e) => setField(f.key, e.target.value)}
                      />
                    ) : f.type === 'boolean' ? (
                      <label className="admin-form-check" style={{ padding: '6px 0' }}>
                        <input
                          type="checkbox"
                          checked={(draft[f.key] ?? 'true') !== 'false'}
                          onChange={(e) => setField(f.key, e.target.checked ? 'true' : 'false')}
                        />
                        <span>{(draft[f.key] ?? 'true') !== 'false' ? 'Enabled (guests can place orders)' : 'Disabled (login required)'}</span>
                      </label>
                    ) : f.type === 'social_accounts' ? (() => {
                      let list = []
                      try { list = JSON.parse(draft[f.key] || '[]'); if (!Array.isArray(list)) list = [] } catch { list = [] }
                      const saveList = (next) => setField(f.key, JSON.stringify(next))
                      return (
                        <div style={{ display: 'grid', gap: 10 }}>
                          {list.length === 0 && (
                            <div className="wp-empty-dashed">
                              No social accounts added yet. Click "+ Add Social Account" to add one.
                            </div>
                          )}
                          {list.map((acc, idx) => {
                            const iconCls = resolveSocialIconClass(acc)
                            return (
                              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '40px 1fr 1.4fr 1fr auto', gap: 8, alignItems: 'center' }}>
                                <span style={{ width: 38, height: 38, borderRadius: 8, background: '#eff6ff', color: '#0046be', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem' }} title={iconCls}>
                                  <i className={iconCls} aria-hidden="true" />
                                </span>
                                <input
                                  className="admin-input"
                                  placeholder="Platform (e.g. Instagram)"
                                  value={acc.name || ''}
                                  onChange={(e) => {
                                    const next = list.map((x, i) => i === idx ? { ...x, name: e.target.value } : x)
                                    saveList(next)
                                  }}
                                />
                                <input
                                  className="admin-input"
                                  placeholder="Profile URL (https://…)"
                                  value={acc.url || ''}
                                  onChange={(e) => {
                                    const next = list.map((x, i) => i === idx ? { ...x, url: e.target.value } : x)
                                    saveList(next)
                                  }}
                                />
                                <input
                                  className="admin-input"
                                  placeholder="FA class (auto)"
                                  value={acc.icon || ''}
                                  onChange={(e) => {
                                    const next = list.map((x, i) => i === idx ? { ...x, icon: e.target.value } : x)
                                    saveList(next)
                                  }}
                                />
                                <button
                                  type="button"
                                  className="admin-btn-sm del"
                                  onClick={() => saveList(list.filter((_, i) => i !== idx))}
                                >
                                  Remove
                                </button>
                              </div>
                            )
                          })}
                          <div>
                            <button
                              type="button"
                              className="admin-btn-sm"
                              onClick={() => saveList([...list, { name: '', url: '', icon: '' }])}
                            >
                              + Add Social Account
                            </button>
                          </div>
                        </div>
                      )
                    })() : f.type === 'image' ? (
                      <div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                          <input
                            className="admin-input"
                            style={{ flex: 1, minWidth: 220 }}
                            type="text"
                            placeholder={f.placeholder}
                            value={draft[f.key] ?? ''}
                            onChange={(e) => setField(f.key, e.target.value)}
                          />
                          <label className="admin-btn-sm" style={{ cursor: 'pointer', whiteSpace: 'nowrap', margin: 0 }}>
                            {uploadingKey === f.key ? 'Uploading…' : 'Upload Image'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              style={{ display: 'none' }}
                              disabled={uploadingKey === f.key}
                              onChange={(e) => handleImageUpload(f.key, e)}
                            />
                          </label>
                          {draft[f.key] && (
                            <button type="button" className="admin-btn-sm del" onClick={() => setField(f.key, '')}>
                              Clear
                            </button>
                          )}
                        </div>
                        <small style={{ color: '#64748b', display: 'block', marginTop: 4 }}>
                          {f.key === 'site.favicon_url'
                            ? 'Recommended: 64×64 px (1:1 square PNG/WebP)'
                            : 'Recommended: 400×120 px (transparent PNG/WebP)'}
                        </small>
                        {draft[f.key] && (
                          <div className="wp-img-preview-box">
                            <img src={draft[f.key]} alt={`${f.label} preview`} style={{ maxHeight: f.key === 'site.favicon_url' ? 32 : 44, display: 'block' }} />
                          </div>
                        )}
                      </div>
                    ) : (
                      <input
                        className="admin-input"
                        type={f.type || 'text'}
                        placeholder={f.placeholder}
                        value={draft[f.key] ?? ''}
                        onChange={(e) => setField(f.key, e.target.value)}
                      />
                    )}
                    {f.helper && <small style={{ color: '#6b7280' }}>{f.helper}</small>}
                  </div>
                ))}

                {activeGroup === 'social' && (() => {
                  let accounts = []
                  try { accounts = JSON.parse(draft['social.accounts_json'] || '[]') } catch { accounts = [] }
                  if (!Array.isArray(accounts)) accounts = []
                  const updateAccounts = (next) => setField('social.accounts_json', JSON.stringify(next))
                  return (
                    <div style={{ marginTop: 14, padding: 14, border: '1px solid #e2e8f0', borderRadius: 10, background: '#f8fafc' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <div>
                          <h4 style={{ margin: 0 }}>Dynamic Social Media Accounts</h4>
                          <small style={{ color: '#64748b' }}>Add any social media platforms (shown in Footer and Contact Us page).</small>
                        </div>
                        <button type="button" className="admin-btn-sm" onClick={() => updateAccounts([...accounts, { name: '', icon: '🔗', url: '' }])}>+ Add Social Account</button>
                      </div>
                      {accounts.length === 0 ? (
                        <p style={{ margin: 0, color: '#64748b', fontSize: '0.84rem' }}>No custom social accounts added yet (using the 4 default fields above).</p>
                      ) : accounts.map((acc, idx) => (
                        <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
                          <input className="admin-input" style={{ width: 120 }} placeholder="Platform (e.g. TikTok)" value={acc.name || ''} onChange={(e) => { const n = [...accounts]; n[idx] = { ...acc, name: e.target.value }; updateAccounts(n) }} />
                          <input className="admin-input" style={{ width: 70 }} placeholder="Icon" value={acc.icon || ''} onChange={(e) => { const n = [...accounts]; n[idx] = { ...acc, icon: e.target.value }; updateAccounts(n) }} />
                          <input className="admin-input" style={{ flex: 1, minWidth: 180 }} placeholder="https://..." value={acc.url || ''} onChange={(e) => { const n = [...accounts]; n[idx] = { ...acc, url: e.target.value }; updateAccounts(n) }} />
                          <button type="button" className="admin-btn-sm del" onClick={() => updateAccounts(accounts.filter((_, i) => i !== idx))}>✕</button>
                        </div>
                      ))}
                    </div>
                  )
                })()}
              </>
            ) : (
              <>
                <div>
                  <h3 style={{ margin: '0 0 4px' }}>⚙️ Advanced / Custom Settings</h3>
                  <p style={{ margin: 0, color: '#6b7280', fontSize: '0.9rem' }}>Edit or add custom configuration keys stored in the database.</p>
                </div>

                <div className="wp-inline-row">
                  <input className="admin-input" style={{ flex: 1 }} placeholder="key (e.g. store.currency)" value={newKey} onChange={(e) => setNewKey(e.target.value)} />
                  <input className="admin-input" style={{ flex: 1 }} placeholder="value" value={newVal} onChange={(e) => setNewVal(e.target.value)} />
                  <button type="button" className="btn-outline" onClick={addCustomSetting}>+ Add</button>
                </div>

                {customEntries.length === 0 ? (
                  <div className="wp-empty">No extra custom settings yet.</div>
                ) : (
                  <div className="wp-item-list">
                    {customEntries.map(([k, v]) => (
                      <div key={k} className="wp-inline-row">
                        <code style={{ minWidth: 180, fontWeight: 600 }}>{k}</code>
                        <input
                          className="admin-input"
                          style={{ flex: 1 }}
                          value={v ?? ''}
                          onChange={(e) => setField(k, e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {activeGroup !== 'integrations' && (
              <div className="wp-menu-footer">
                <button type="button" className="btn-red" onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving…' : 'Save All Changes'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
