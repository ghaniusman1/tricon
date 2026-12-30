import { useToast } from '../context/ToastContext.jsx'

export const ToastContainer = () => {
  const { toasts, removeToast } = useToast()

  if (!toasts.length) return null

  return (
    <div className="toast-container">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast toast--${t.type}`}
          onClick={() => removeToast(t.id)}
        >
          <div className="toast-icon">
            {t.type === 'success' ? '✓' : t.type === 'error' ? '!' : 'i'}
          </div>
          <div className="toast-message">{t.message}</div>
          <button className="toast-dismiss" onClick={(e) => { e.stopPropagation(); removeToast(t.id) }}>✕</button>
        </div>
      ))}
    </div>
  )
}
