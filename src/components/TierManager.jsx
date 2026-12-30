import { useState } from 'react'

const normalize = (tiers) => (Array.isArray(tiers) ? tiers : [])

export const TierManager = ({ value = [], onChange, label = 'Price Tiers' }) => {
  const [tiers, setTiers] = useState(() => normalize(value))
  const [minQty, setMinQty] = useState('')
  const [price, setPrice] = useState('')

  const commit = (next) => {
    setTiers(next)
    onChange(next)
  }

  const addTier = () => {
    const q = Number(minQty)
    const p = Number(price)
    if (!Number.isInteger(q) || q <= 0 || !(p > 0)) return
    if (tiers.some((t) => Number(t.minQty) === q)) {
      window.alert(`A tier for quantity ${q} already exists`)
      return
    }
    commit([...tiers, { minQty: String(q), price: String(p) }]
      .sort((a, b) => Number(a.minQty) - Number(b.minQty)))
    setMinQty('')
    setPrice('')
  }

  const updateTier = (index, field, val) =>
    commit(tiers.map((t, i) => (i === index ? { ...t, [field]: val } : t)))

  const removeTier = (index) => commit(tiers.filter((_, i) => i !== index))

  return (
    <div className="tier-manager">
      <label className="tier-manager-label">{label}</label>

      <div className="tier-list">
        {tiers.length === 0 && (
          <div className="tier-empty">No quantity tiers — every quantity uses the base price.</div>
        )}
        {tiers.map((t, i) => (
          <div className="tier-item" key={i}>
            <input
              className="tier-qty-input"
              value={t.minQty}
              onChange={(e) => updateTier(i, 'minQty', e.target.value)}
              placeholder="Min qty"
              inputMode="numeric"
              aria-label="Minimum quantity"
            />
            <span className="tier-arrow">→</span>
            <input
              className="tier-price-input"
              value={t.price}
              onChange={(e) => updateTier(i, 'price', e.target.value)}
              placeholder="Unit price"
              type="number"
              min="0"
              step="0.01"
              aria-label="Tier price"
            />
            <button className="btn-small btn-remove" onClick={() => removeTier(i)} title="Remove tier">
              ✕
            </button>
          </div>
        ))}
      </div>

      <div className="tier-add">
        <input
          className="tier-qty-input"
          value={minQty}
          onChange={(e) => setMinQty(e.target.value)}
          placeholder="Min qty"
          inputMode="numeric"
          aria-label="New tier minimum quantity"
        />
        <span className="tier-arrow">→</span>
        <input
          className="tier-price-input"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Unit price"
          type="number"
          min="0"
          step="0.01"
          aria-label="New tier price"
        />
        <button className="btn-add" onClick={addTier} disabled={!(Number(minQty) > 0 && Number(price) > 0)}>
          Add Tier
        </button>
      </div>

      <p className="form-hint">
        Unit price applied at this quantity and above. The highest matching tier wins; the base price is used below the first tier.
      </p>
    </div>
  )
}