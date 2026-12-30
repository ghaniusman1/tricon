import { useState } from 'react'

// Parse colors from backend JSON string format.
// Backend stores ColorsJson as a string. It may be:
//   - '["Black","White"]' (array of strings, legacy)
//   - '[{"name":"Black","hex":"#000000"},...]' (array of objects, new)
const parseColors = (colorsJson) => {
  if (!colorsJson) return []
  try {
    const arr = JSON.parse(colorsJson)
    if (!Array.isArray(arr)) return []
    return arr.map((c) => {
      if (typeof c === 'string') return { name: c, hex: '#000000' }
      return { name: c.name || '', hex: c.hex || '#000000' }
    })
  } catch { return [] }
}

const serializeColors = (colors) => {
  return JSON.stringify(colors.map((c) => ({ name: c.name, hex: c.hex })))
}

export const ColorManager = ({ value, onChange, label = 'Colors' }) => {
  const [colors, setColors] = useState(() => parseColors(value))
  const [newName, setNewName] = useState('')
  const [newHex, setNewHex] = useState('#000000')
  const [editIndex, setEditIndex] = useState(null)
  const [editName, setEditName] = useState('')
  const [editHex, setEditHex] = useState('')

  const addColor = () => {
    const name = newName.trim()
    if (!name) return
    const exists = colors.some((c) => c.name.toLowerCase() === name.toLowerCase())
    if (exists) {
      alert(`"${name}" already exists`)
      return
    }
    const next = [...colors, { name, hex: newHex }]
    setColors(next)
    onChange(serializeColors(next))
    setNewName('')
    setNewHex('#000000')
  }

  const removeColor = (index) => {
    const next = colors.filter((_, i) => i !== index)
    setColors(next)
    onChange(serializeColors(next))
  }

  const startEdit = (index) => {
    setEditIndex(index)
    setEditName(colors[index].name)
    setEditHex(colors[index].hex)
  }

  const saveEdit = () => {
    const name = editName.trim()
    if (!name) return
    const next = [...colors]
    next[editIndex] = { name, hex: editHex }
    setColors(next)
    onChange(serializeColors(next))
    setEditIndex(null)
  }

  const cancelEdit = () => setEditIndex(null)

  return (
    <div className="color-manager">
      <label className="color-manager-label">{label}</label>

      {/* Existing colors list */}
      <div className="color-list">
        {colors.map((c, i) => (
          editIndex === i ? (
            <div key={i} className="color-item editing">
              <input
                className="color-name-input"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Color name"
                autoFocus
              />
              <input
                className="color-hex-input"
                type="color"
                value={editHex}
                onChange={(e) => setEditHex(e.target.value)}
              />
              <button className="btn-small btn-save" onClick={saveEdit}>Save</button>
              <button className="btn-small btn-cancel" onClick={cancelEdit}>Cancel</button>
            </div>
          ) : (
            <div key={i} className="color-item">
              <span className="color-name">{c.name}</span>
              <span className="color-preview" style={{ backgroundColor: c.hex }} />
              <button className="btn-small btn-edit" onClick={() => startEdit(i)} title="Edit">Edit</button>
              <button className="btn-small btn-remove" onClick={() => removeColor(i)} title="Remove">Remove</button>
            </div>
          )
        ))}
        {colors.length === 0 && <div className="color-empty">No colors added yet</div>}
      </div>

      {/* Add new color */}
      <div className="color-add">
        <input
          className="color-name-input"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Color name (e.g. Black)"
        />
        <input
          className="color-hex-input"
          type="color"
          value={newHex}
          onChange={(e) => setNewHex(e.target.value)}
        />
        <button className="btn-add" onClick={addColor} disabled={!newName.trim()}>
          Add Color
        </button>
      </div>
    </div>
  )
}
