import { useState } from 'react'

const DEFAULT_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL']

const parseSizes = (sizesJson) => {
  if (!sizesJson) return []
  try {
    const arr = JSON.parse(sizesJson)
    return Array.isArray(arr) ? arr.filter(Boolean) : []
  } catch { return [] }
}

export const SizeManager = ({ value, onChange, label = 'Sizes' }) => {
  const [sizes, setSizes] = useState(() => parseSizes(value))
  const [newSize, setNewSize] = useState('')

  const handleToggleSize = (size) => {
    if (sizes.includes(size)) {
      const next = sizes.filter((s) => s !== size)
      setSizes(next)
      onChange(JSON.stringify(next))
    } else {
      const next = [...sizes, size]
      setSizes(next)
      onChange(JSON.stringify(next))
    }
  }

  const addCustomSize = (e) => {
    e.preventDefault()
    const size = newSize.trim().toUpperCase()
    if (!size) return
    if (sizes.includes(size)) return
    const next = [...sizes, size]
    setSizes(next)
    onChange(JSON.stringify(next))
    setNewSize('')
  }

  const removeSize = (size) => {
    const next = sizes.filter((s) => s !== size)
    setSizes(next)
    onChange(JSON.stringify(next))
  }

  const isSelected = (size) => sizes.includes(size)

  return (
    <div className="size-manager">
      <label className="size-manager-label">{label}</label>

      <div className="size-chips">
        {DEFAULT_SIZES.map((size) => (
          <button
            key={size}
            type="button"
            className={`size-chip ${isSelected(size) ? 'on' : ''}`}
            onClick={() => handleToggleSize(size)}
            aria-pressed={isSelected(size)}
          >
            {size}
          </button>
        ))}
      </div>

      <div className="size-custom">
        <div className="size-add-form" onKeyDown={(e) => { if (e.key === 'Enter') addCustomSize(e) }}>
          <input
            className="size-new-input"
            value={newSize}
            onChange={(e) => setNewSize(e.target.value)}
            placeholder="Custom size (e.g. 2XL)"
            maxLength="5"
          />
          <button type="button" className="btn-add-size" onClick={addCustomSize} disabled={!newSize.trim() || sizes.includes(newSize.trim().toUpperCase())}>
            Add
          </button>
        </div>
        {sizes.length > 0 && (
          <p className="size-hint">
            Selected: {sizes.join(', ')}
          </p>
        )}
      </div>

      {/* Remove individual sizes (for custom/added ones) */}
      {sizes.length > 0 && (
        <div className="size-removable">
          {sizes.map((size) => (
            <button
              key={size}
              type="button"
              className="btn-remove-size"
              onClick={() => removeSize(size)}
              title={`Remove ${size}`}
            >
              ✕ {size}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
