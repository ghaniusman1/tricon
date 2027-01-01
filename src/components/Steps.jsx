// steps: (string | { key?, label, sub?, date?, icon? })[], current: active 0-based index, completed: all steps up to current are done
const CheckSvg = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
)

const StepIcon = ({ type, index }) => {
  if (type === 'placed') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
        <line x1="3" y1="6" x2="21" y2="6" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    )
  }
  if (type === 'processing') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
        <line x1="12" y1="22.08" x2="12" y2="12" />
      </svg>
    )
  }
  if (type === 'shipped') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="1" y="3" width="15" height="13" />
        <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
        <circle cx="5.5" cy="18.5" r="2.5" />
        <circle cx="18.5" cy="18.5" r="2.5" />
      </svg>
    )
  }
  if (type === 'delivered') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    )
  }
  return <span>{index + 1}</span>
}

export default function Steps({ steps = [], current = 0, completed = false }) {
  const total = steps.length
  const clamped = Math.max(0, Math.min(current, Math.max(0, total - 1)))
  const pct = total > 1 ? (clamped / (total - 1)) * 100 : 100

  return (
    <div className="steps-tracker" role="region" aria-label="Order progress">
      <div className="steps-track-rail" aria-hidden="true">
        <div className="steps-track-fill" style={{ width: `${pct}%` }} />
      </div>
      <ol className="steps-advanced" style={{ '--steps-count': total }}>
        {steps.map((raw, i) => {
          const item = typeof raw === 'string' ? { key: raw, label: raw } : raw
          const isDone = completed ? i <= clamped : i < clamped
          const isActive = !completed && i === clamped
          const stateClass = isDone ? 'done' : isActive ? 'active' : 'upcoming'

          return (
            <li key={item.key || item.label || i} className={`step-node ${stateClass}`}>
              <div className="step-circle" aria-current={isActive ? 'step' : undefined}>
                {isDone ? <CheckSvg /> : <StepIcon type={item.icon} index={i} />}
              </div>
              <div className="step-meta">
                <span className="step-label">{item.label}</span>
                {item.sub && <span className="step-sub">{item.sub}</span>}
                {item.date && <span className="step-date">{item.date}</span>}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
