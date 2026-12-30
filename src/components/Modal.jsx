import { useEffect, useRef, useCallback } from 'react'

export function Modal({ open, onClose, title, children, showClose = true }) {
  const panelRef = useRef(null)
  const scrollPosition = useRef(0)

  // Lock body scroll when modal opens, restore when closes
  useEffect(() => {
    if (open) {
      scrollPosition.current = window.scrollY
      document.body.style.overflow = 'hidden'
      document.body.style.position = 'fixed'
      document.body.style.width = '100%'
      document.body.style.top = `-${scrollPosition.current}px`
    } else {
      document.body.style.overflow = ''
      document.body.style.position = ''
      document.body.style.width = ''
      document.body.style.top = ''
      window.scrollTo(0, scrollPosition.current)
    }
  }, [open])

  // Close on Escape key
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Escape') onClose()
  }, [onClose])

  useEffect(() => {
    if (open) window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, handleKeyDown])

  if (!open) return null

  return (
    <>
      {/* Full-screen overlay */}
      <div className="modal-backdrop" onClick={onClose} />
      <div className="modal-panel" ref={panelRef} onClick={(e) => e.stopPropagation()}>
        {title && (
          <div className="modal-header">
            <h3 className="modal-title">{title}</h3>
            {showClose && <button className="modal-close" onClick={onClose} aria-label="Close modal">✕</button>}
          </div>
        )}
        <div className="modal-body">{children}</div>
      </div>
    </>
  )
}

export default Modal
