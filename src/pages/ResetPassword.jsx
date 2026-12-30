import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { resetPassword } from '../api/index.js'
import Field from '../components/Field.jsx'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const token = params.get('token') || ''

  const [p, setP] = useState({ password: '', confirm: '' })
  const [errs, setErrs] = useState({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const v = {}
    if (!token) { v.token = 'Invalid reset link.' }
    if (p.password.length < 6) v.password = 'Password must be at least 6 characters'
    if (p.confirm !== p.password) v.confirm = 'Passwords do not match'
    setErrs(v)
    if (Object.keys(v).length) return
    setBusy(true); setErr('')
    try {
      await resetPassword(token, p.password)
      // Clear the token from the URL before showing success.
      nav('/reset-password', { replace: true })
      setDone(true)
    } catch (e2) {
      setErr(e2.message || 'Something went wrong. Please try again later.')
    } finally {
      setBusy(false)
    }
  }

  if (!token) {
    return (
      <div className="container">
        <div className="auth">
          <h1>Reset password</h1>
          <p>This reset link is missing or invalid.</p>
          <div className="auth-links">
            <Link to="/signup" className="auth-switch">Back to sign in</Link> <span className="auth-sep">·</span>
            <Link to="/forgot-password">Request a new link</Link>
          </div>
        </div>
      </div>
    )
  }

  if (done) {
    return (
      <div className="container">
        <div className="auth">
          <h1>Password reset</h1>
          <p className="success">Your password has been reset successfully.</p>
          <p className="auth-note">You can now sign in with your new password.</p>
          <div className="auth-links">
            <Link to="/signup" className="auth-switch">Sign in</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container">
      <div className="auth">
        <h1>Reset password</h1>
        <p>Choose a new password for your account.</p>
        <Field label="New password" type="password" name="password" autoComplete="new-password" placeholder="At least 6 characters" value={p.password} onChange={(e) => setP({ ...p, password: e.target.value })} error={errs.password} />
        <Field label="Confirm password" type="password" name="confirm" autoComplete="new-password" placeholder="Repeat your new password" value={p.confirm} onChange={(e) => setP({ ...p, confirm: e.target.value })} error={errs.confirm} />
        {err && <p className="coupon-err" role="alert">{err}</p>}
        <button type="button" className="btn-red block" onClick={submit} disabled={busy}>
          {busy ? 'Resetting…' : 'Reset password'}
        </button>
        <div className="auth-links">
          <span className="auth-sep">Didn’t receive a link? </span>
          <Link to="/forgot-password">Request again</Link>
        </div>
      </div>
    </div>
  )
}