import { useState } from 'react'
import { Link } from 'react-router-dom'
import { forgotPassword } from '../api/index.js'
import Field from '../components/Field.jsx'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [errs, setErrs] = useState({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const v = {}
    if (!EMAIL_RE.test(email.trim())) v.email = 'Enter a valid email address'
    setErrs(v)
    if (Object.keys(v).length) return
    setBusy(true); setErr('')
    try {
      await forgotPassword(email.trim())
      // Always show a generic message: never reveal whether the email has an account.
      setSent(true)
    } catch (e2) {
      setErr(e2.message || 'Something went wrong. Please try again later.')
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <div className="container">
        <div className="auth">
          <h1>Reset password</h1>
          <p>If an account with that email address exists, we have sent reset instructions.</p>
          <p className="auth-note">Check your inbox (and spam folder). The link expires after it is used or after a short time.</p>
          <div className="auth-links">
            <Link to="/signup" className="auth-switch">Back to sign in</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container">
      <div className="auth">
        <h1>Reset password</h1>
        <p>Enter your email and we will send reset instructions.</p>
        <Field label="Email" type="email" name="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} />
        {err && <p className="coupon-err" role="alert">{err}</p>}
        <button type="button" className="btn-red block" onClick={submit} disabled={busy}>
          {busy ? 'Sending…' : 'Send reset instructions'}
        </button>
        <div className="auth-links">
          <span className="auth-alt">Remember your password? </span>
          <Link to="/signup" className="auth-switch">Sign in</Link>
        </div>
      </div>
    </div>
  )
}