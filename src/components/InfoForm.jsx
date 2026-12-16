import { useState } from 'react'

// fields: [{ name, placeholder, type?: 'text'|'email'|'textarea'|'select', options? }]
// done: node shown after submit, or (values) => node
export default function InfoForm({ fields, button, done, onSubmit }) {
  const [values, setValues] = useState(null)

  const submit = (e) => {
    e.preventDefault()
    const v = Object.fromEntries(new FormData(e.currentTarget))
    onSubmit?.(v)
    setValues(v)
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
        <button className="btn-red">{button}</button>
      </form>
      {values && (typeof done === 'function' ? done(values) : <p className="info-ok">✓ {done}</p>)}
    </>
  )
}
