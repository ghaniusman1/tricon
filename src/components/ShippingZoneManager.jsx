import { useEffect, useState } from 'react'
import Button from './Button.jsx'

export default function ShippingZoneManager({ settings = {}, onSaveBulk, showSuccess, showError }) {
  const [zones, setZones] = useState([])
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    try {
      const parsed = JSON.parse(settings['shipping.zones_json'] || '[]')
      setZones(Array.isArray(parsed) ? parsed : [])
    } catch {
      setZones([])
    }
    setDirty(false)
  }, [settings['shipping.zones_json']])

  const updateZones = (next) => {
    setZones(next)
    setDirty(true)
  }

  const addZone = () => {
    updateZones([
      ...zones,
      { name: 'New Shipping Zone', states: [], flatRate: 0, freeThreshold: 0, isFree: true },
    ])
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await onSaveBulk?.({ 'shipping.zones_json': JSON.stringify(zones) })
      setDirty(false)
      showSuccess?.('Shipping zones saved')
    } catch (e) {
      showError?.(e.message || 'Failed to save shipping zones')
    } finally {
      setSaving(false)
    }
  }

  const freeZones = zones.filter((z) => z.isFree).length
  const paidZones = zones.length - freeZones
  const coveredStates = new Set(zones.flatMap((z) => Array.isArray(z.states) ? z.states : [])).size

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>Shipping Zones</h1>
          <p className="admin-subtitle">Configure free shipping zones or custom state-level rates for US deliveries.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button size="sm" variant="outline" onClick={addZone}>+ Add Zone</Button>
          <Button size="sm" variant="primary" onClick={handleSave} loading={saving} disabled={!dirty && !saving}>
            {dirty ? 'Save Changes' : 'Saved'}
          </Button>
        </div>
      </div>

      <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
        <div className="admin-card" style={{ padding: 14 }}><small style={{ color: '#64748b' }}>Total Zones</small><div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{zones.length}</div></div>
        <div className="admin-card" style={{ padding: 14 }}><small style={{ color: '#059669' }}>Free Shipping Zones</small><div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#059669' }}>{freeZones}</div></div>
        <div className="admin-card" style={{ padding: 14 }}><small style={{ color: '#2563eb' }}>Custom Rate Zones</small><div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#2563eb' }}>{paidZones}</div></div>
        <div className="admin-card" style={{ padding: 14 }}><small style={{ color: '#64748b' }}>US States Covered</small><div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{coveredStates}</div></div>
      </div>

      <div className="admin-card" style={{ padding: 18 }}>
        {zones.length === 0 ? (
          <div className="admin-empty" style={{ padding: 28 }}>
            <p style={{ margin: '0 0 12px' }}>No custom US state shipping zones configured. The global shipping rate applies to all states.</p>
            <Button size="sm" variant="primary" onClick={addZone}>+ Add Your First Zone</Button>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {zones.map((z, idx) => (
              <div key={idx} className="admin-card" style={{ padding: 14, borderRadius: 10 }}>
                <div className="admin-form-row">
                  <div className="wp-field">
                    <label>Zone Name</label>
                    <input
                      className="admin-input"
                      placeholder="e.g. West Coast Express"
                      value={z.name || ''}
                      onChange={(e) => {
                        const n = [...zones]
                        n[idx] = { ...z, name: e.target.value }
                        updateZones(n)
                      }}
                    />
                  </div>
                  <div className="wp-field">
                    <label>US States (comma-separated, e.g. CA, NY, TX)</label>
                    <input
                      className="admin-input"
                      placeholder="CA, NY, TX"
                      value={(z.states || []).join(', ')}
                      onChange={(e) => {
                        const n = [...zones]
                        n[idx] = {
                          ...z,
                          states: e.target.value.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
                        }
                        updateZones(n)
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(z.isFree)}
                      onChange={(e) => {
                        const n = [...zones]
                        n[idx] = { ...z, isFree: e.target.checked }
                        updateZones(n)
                      }}
                    />
                    <span>Always Free Shipping</span>
                  </label>
                  {!z.isFree && (
                    <>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <small style={{ color: '#64748b' }}>Flat Rate ($)</small>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="admin-input"
                          style={{ width: 110 }}
                          value={z.flatRate ?? 0}
                          onChange={(e) => {
                            const n = [...zones]
                            n[idx] = { ...z, flatRate: Number(e.target.value) }
                            updateZones(n)
                          }}
                        />
                      </div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <small style={{ color: '#64748b' }}>Free Over ($)</small>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="admin-input"
                          style={{ width: 120 }}
                          value={z.freeThreshold ?? 0}
                          onChange={(e) => {
                            const n = [...zones]
                            n[idx] = { ...z, freeThreshold: Number(e.target.value) }
                            updateZones(n)
                          }}
                        />
                      </div>
                    </>
                  )}
                  <button
                    type="button"
                    className="admin-btn-sm del"
                    style={{ marginLeft: 'auto' }}
                    onClick={() => updateZones(zones.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
