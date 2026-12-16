const LABELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong']

export function scorePassword(p) {
  if (p.length < 6) return 0
  let s = 1
  if (p.length >= 8) s++
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++
  return Math.min(s, 4)
}

export default function PasswordStrength({ value }) {
  if (!value) return null
  const s = scorePassword(value)
  return (
    <div className={`pw-meter s${s}`} aria-live="polite">
      <div>{[1, 2, 3, 4].map((i) => <i key={i} className={i <= s ? 'on' : ''} />)}</div>
      <small>{LABELS[s]}</small>
    </div>
  )
}
