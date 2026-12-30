import { useState } from 'react'

// fields: [{ name, placeholder, type?: 'text'|'email'|'number'|'textarea'|'select', options? }]
// done: node shown after submit, or (values, result) => node
// onSubmit: optional async handler(values) -> result (throws Error on failure)
export default function InfoForm({ fields, button, done, onSubmit }) {
  const [values, setValues] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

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
      form.reset()
    } catch (error) {
      setErr(error?.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <form className="info-form" onSubmit={submit}>
        {fields.map(({ name, placeholder, type = 'text', options }) => {
          if (type === 'textarea') return <textarea key={name} name={name} required rows={5} placeholder={placeholder} />
          if (type === 'select') {
            return (
              <select key={name} name={name} required defaultValue="">
                <option value="" disabled>{placeholder}</option>
                {options.map((o) => <option key={o}>{o}</option>)}
              </select>
            )
          }
          return <input key={name} name={name} type={type} required placeholder={placeholder} />
        })}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn-red" disabled={busy}>{busy ? 'Submitting…' : button}</button>
      </form>
      {values && (typeof done === 'function' ? done(values, result) : <p className="info-ok">✓ {done}</p>)}
    </>
  )
}
