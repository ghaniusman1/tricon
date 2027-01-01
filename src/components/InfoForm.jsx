import { useEffect, useRef, useState } from 'react'

// fields: [{ name, placeholder, type?: 'text'|'email'|'number'|'textarea'|'select', options? }]
// done: node shown after submit, or (values, result) => node
// onSubmit: optional async handler(values) -> result (throws Error on failure)
export default function InfoForm({ fields, button, done, onSubmit, autoSubmit = false }) {
  const [values, setValues] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const autoRan = useRef(false)

  useEffect(() => {
    if (!autoSubmit || autoRan.current || !onSubmit) return
    const initial = {}
    for (const f of fields) {
      if (f.defaultValue !== undefined && f.defaultValue !== '') {
        initial[f.name] = String(f.defaultValue)
      }
    }
    if (Object.keys(initial).length === 0) return
    autoRan.current = true
    setBusy(true)
    setErr('')
    onSubmit(initial)
      .then((res) => {
        setResult(res)
        setValues(initial)
      })
      .catch((error) => {
        setErr(error?.message || 'Something went wrong. Please try again.')
      })
      .finally(() => setBusy(false))
  }, [autoSubmit])

  const submit = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const v = Object.fromEntries(new FormData(form))
    setErr('')
    setValues(null)
    setResult(null)
    setBusy(true)
    try {
      const res = onSubmit ? await onSubmit(v) : null
      setResult(res)
      setValues(v)
      if (!autoSubmit) form.reset()
    } catch (error) {
      setErr(error?.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <form className="info-form" onSubmit={submit}>
        {fields.map(({ name, placeholder, type = 'text', options, defaultValue, inputMode }) => {
          if (type === 'textarea') return <textarea key={name} name={name} required rows={5} placeholder={placeholder} defaultValue={defaultValue} />
          if (type === 'select') {
            return (
              <select key={name} name={name} required defaultValue={defaultValue || ''}>
                <option value="" disabled>{placeholder}</option>
                {options.map((o) => <option key={o}>{o}</option>)}
              </select>
            )
          }
          return <input key={name} name={name} type={type} required placeholder={placeholder} defaultValue={defaultValue} inputMode={inputMode} />
        })}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn-red" disabled={busy}>{busy ? 'Submitting…' : button}</button>
      </form>
      {values && (typeof done === 'function' ? done(values, result) : <p className="info-ok">✓ {done}</p>)}
    </>
  )
}
