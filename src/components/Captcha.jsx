import { useCallback, useEffect, useState } from 'react'

const make = () => ({ a: 1 + Math.floor(Math.random() * 9), b: 1 + Math.floor(Math.random() * 9) })

// simple human check. onChange(true|false) reports whether the answer is correct.
// Swap for reCAPTCHA / Cloudflare Turnstile once you have site keys + server-side verification.
export default function Captcha({ onChange, error, resetKey }) {
  const [q, setQ] = useState(make)
  const [val, setVal] = useState('')
  const ok = Number(val) === q.a + q.b && val !== ''

  const refresh = useCallback(() => { setQ(make()); setVal('') }, [])
  useEffect(() => { onChange(ok) }, [ok]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { refresh() }, [resetKey, refresh])

  return (
    <div className={`cap ${ok ? 'ok' : ''} ${error ? 'has-err' : ''}`}>
      <span className="cap-q">Security check</span>
      <div className="cap-row">
        <b>{q.a} + {q.b} =</b>
        <input inputMode="numeric" aria-label="Answer the security question" placeholder="?" value={val} onChange={(e) => setVal(e.target.value.replace(/\D/g, '').slice(0, 2))} />
        {ok ? <span className="cap-tick">✓ Verified</span> : (
          <button type="button" className="cap-new" onClick={refresh} aria-label="New question">↻</button>
        )}
      </div>
      {error && !ok && <small className="fld-err" role="alert">{error}</small>}
    </div>
  )
}
