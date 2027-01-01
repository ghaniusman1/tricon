import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import Captcha from '../components/Captcha.jsx'
import SocialButtons from '../components/SocialButtons.jsx'
import Field from '../components/Field.jsx'
import PasswordStrength from '../components/PasswordStrength.jsx'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(mode, f) {
  const e = {}
  if (mode === 'register' && f.name.trim().length < 2) e.name = 'Please enter your full name'
  if (!EMAIL_RE.test(f.email)) e.email = 'Enter a valid email address'
  if (f.password.length < 6) e.password = 'Password must be at least 6 characters'
  if (mode === 'register' && !f.agree) e.agree = 'Please accept the terms to continue'
  if (!f.human) e.human = 'Please solve the security check'
  return e
}

export default function Signup() {
  const { login, register, isAuthenticated } = useAuth()
  const { get } = useSettings()
  const freeThreshold = get('shipping.free_threshold', '10')
  const returnDays = get('shipping.return_days', '30')
  const PERKS = [
    ['🚚', `Free shipping on orders over US $${freeThreshold}`],
    ['🛡', 'Buyer Protection on every order'],
    ['↩', `${returnDays}-day easy returns`],
    ['🏷', 'Exclusive member-only deals'],
  ]
  const nav = useNavigate()
  const [mode, setMode] = useState('signin')
  const [f, setF] = useState({ name: '', email: '', password: '', agree: false, human: false })
  const [errs, setErrs] = useState({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [socialBusy, setSocialBusy] = useState('')

  useEffect(() => {
    if (isAuthenticated) {
      nav('/')
    }
  }, [isAuthenticated, nav])

  if (isAuthenticated) return null

  const ch = (e) => {
    const { name, type, checked, value } = e.target
    setF({ ...f, [name]: type === 'checkbox' ? checked : value })
    if (errs[name]) setErrs({ ...errs, [name]: undefined })
  }
  const setHuman = useCallback((ok) => { setF((p) => ({ ...p, human: ok })); if (ok) setErrs((p) => ({ ...p, human: undefined })) }, [])
  const switchMode = (m) => { setMode(m); setErrs({}); setErr('') }

  const submit = async (e) => {
    e.preventDefault()
    const v = validate(mode, f)
    setErrs(v)
    if (Object.keys(v).length) return
    setBusy(true); setErr('')
    try {
      if (mode === 'register') {
        await register({ name: f.name, email: f.email, password: f.password })
      } else {
        await login({ email: f.email, password: f.password })
      }
      nav('/')
    } catch (e2) {
      setErr(e2.message)
    } finally {
      setBusy(false)
    }
  }

  const social = async (provider) => {
    setSocialBusy(provider); setErr('')
    try {
      // Social login requires server-side IdToken validation — stubbed in the API.
      // Replace with real provider SDK flow when Google/Facebook credentials are configured.
      setErr(`Social login via ${provider} is not yet configured. Please use email instead.`)
    } catch (e2) {
      setErr(e2.message)
    } finally {
      setSocialBusy('')
    }
  }

  const isReg = mode === 'register'
  return (
    <div className="container">
      <div className="auth-wrap">
        <aside className="auth-side">
          <Link to="/" className="logo">tricon<i>.</i></Link>
          <h2>{isReg ? 'Join Tricon today' : 'Welcome back'}</h2>
          <p>{isReg ? 'Create your free account and start saving.' : 'Sign in to track orders, save favourites and check out faster.'}</p>
          <ul>{PERKS.map(([ic, t]) => <li key={t}><span>{ic}</span>{t}</li>)}</ul>
        </aside>

        <form className="auth-card" onSubmit={submit} noValidate>
          <h1>{isReg ? 'Create account' : 'Sign in'}</h1>
          <p className="auth-sub">
            {isReg ? 'Already have an account? ' : 'New to Tricon? '}
            <button type="button" className="auth-switch" onClick={() => switchMode(isReg ? 'signin' : 'register')}>
              {isReg ? 'Sign in' : 'Create an account'}
            </button>
          </p>

          <SocialButtons providers={['Google', 'Facebook']} onPick={social} busy={socialBusy} />
          <div className="auth-or"><span>or use your email</span></div>

          {isReg && <Field label="Full name" name="name" autoComplete="name" placeholder="John Doe" value={f.name} onChange={ch} error={errs.name} />}
          <Field label="Email" type="email" name="email" autoComplete="email" placeholder="you@example.com" value={f.email} onChange={ch} error={errs.email} />
          <Field label="Password" type="password" name="password" autoComplete={isReg ? 'new-password' : 'current-password'} placeholder={isReg ? 'At least 6 characters' : 'Your password'} value={f.password} onChange={ch} error={errs.password} />
          {isReg && <PasswordStrength value={f.password} />}

          {isReg ? (
            <label className={`auth-check ${errs.agree ? 'bad' : ''}`}>
              <input type="checkbox" name="agree" checked={f.agree} onChange={ch} />
              <span>I agree to the <Link to="/terms">Terms of Use</Link> and <Link to="/privacy">Privacy Policy</Link></span>
            </label>
          ) : (
            <div className="auth-row">
              <label className="auth-check"><input type="checkbox" /> <span>Remember me</span></label>
              <Link to="/forgot-password">Forgot password?</Link>
            </div>
          )}
          {errs.agree && <small className="fld-err" role="alert">{errs.agree}</small>}

          <Captcha onChange={setHuman} error={errs.human} resetKey={mode} />

          {err && <p className="coupon-err" role="alert">{err}</p>}
          <button className="btn-red block" disabled={busy}>
            {busy ? <><span className="spin" /> Please wait…</> : isReg ? 'Create account' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}
