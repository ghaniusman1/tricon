import { useEffect, useId, useRef, useState } from 'react'

/**
 * Reusable custom dropdown (replaces the ugly native <select> popup).
 *  - options: [{ value, label, icon? }]
 *  - value / onChange(value)
 *  - Closes on outside click / Escape; Arrow keys + Enter work.
 */
export default function Dropdown({ value, onChange, options, ariaLabel = 'Select', className = '', align = 'left' }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const id = useId()
  const current = options.find((o) => o.value === value) ?? options[0]

  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (!root.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); root.current?.querySelector('.sel-btn')?.focus() } }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const pick = (v) => { onChange(v); setOpen(false); root.current?.querySelector('.sel-btn')?.focus() }

  // arrow-key navigation between options
  const onListKey = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = [...root.current.querySelectorAll('.sel-opt')]
    const i = items.indexOf(document.activeElement)
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }

  const onBtnKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setTimeout(() => root.current?.querySelector('.sel-opt.on, .sel-opt')?.focus(), 0)
    }
  }

  return (
    <div className={`sel ${className}`} ref={root}>
      <button type="button" className="sel-btn" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} aria-label={ariaLabel}
        onClick={() => setOpen(!open)} onKeyDown={onBtnKey}>
        {current.icon && <span className="sel-ic">{current.icon}</span>}
        <span className="sel-label">{current.label}</span>
        <svg className="sel-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>

      {open && (
        <div className={`sel-pop ${align === 'right' ? 'right' : ''}`} id={id} role="listbox" onKeyDown={onListKey}>
          {options.map((o) => (
            <button key={o.value} type="button" role="option" aria-selected={o.value === value}
              className={`sel-opt ${o.value === value ? 'on' : ''}`} onClick={() => pick(o.value)}>
              {o.icon && <span className="sel-ic">{o.icon}</span>}
              <span className="sel-label">{o.label}</span>
              {o.value === value && <span className="sel-check">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
