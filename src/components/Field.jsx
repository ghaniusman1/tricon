import { useId, useState } from 'react'

// labelled input with optional inline error; type="password" gets a show/hide toggle
export default function Field({ label, error, type = 'text', hint, ...props }) {
  const id = useId()
  const [show, setShow] = useState(false)
  const isPw = type === 'password'
  return (
    <div className={`fld ${error ? 'has-err' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="fld-box">
        <input id={id} type={isPw && show ? 'text' : type} aria-invalid={!!error} {...props} />
        {isPw && (
          <button type="button" className="fld-eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {error ? <small className="fld-err" role="alert">{error}</small> : hint && <small>{hint}</small>}
    </div>
  )
}
