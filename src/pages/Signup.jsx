import { useState } from 'react'
import { Link } from 'react-router-dom'
import { login, register } from '../api/index.js'

export default function Signup() {
  const [mode, setMode] = useState('register')
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [user, setUser] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const ch = (e) => setF({ ...f, [e.target.name]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErr('')
    try {
      setUser(await (mode === 'register' ? register(f) : login(f)))
    } catch (e2) {
      setErr(e2.message)
    } finally {
      setBusy(false)
    }
  }

  if (user) return <div className="container empty"><h2>Welcome to Tricon{user.name ? `, ${user.name}` : ''}! 🎉</h2><Link to="/" className="btn-red">Start shopping</Link></div>
  return (
    <div className="container">
      <form className="auth" onSubmit={submit}>
        <div className="auth-tabs">
          <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>Register</button>
          <button type="button" className={mode === 'signin' ? 'on' : ''} onClick={() => setMode('signin')}>Sign in</button>
        </div>
        {mode === 'register' && <input required name="name" placeholder="Full name" value={f.name} onChange={ch} />}
        <input required type="email" name="email" placeholder="Email" value={f.email} onChange={ch} />
        <input required type="password" name="password" minLength={6} placeholder="Password (min 6 characters)" value={f.password} onChange={ch} />
        {err && <p className="coupon-err" role="alert">{err}</p>}
        <button className="btn-red block" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}</button>
        <small>By continuing you agree to Tricon's Terms of Use and Privacy Policy.</small>
      </form>
    </div>
  )
}
