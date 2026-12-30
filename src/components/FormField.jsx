export const FormField = ({ label, name, value, onChange, type = 'text', placeholder, required, error, helper, inputProps, step }) => {
  const computedStep = type === 'number' ? (step ?? 'any') : undefined
  return (
    <div className="form-field">
      {label && (
        <label className="form-field-label">
          {label}
          {required && <span className="form-field-required" aria-hidden="true"> *</span>}
        </label>
      )}
      <input
        className={`form-field-input ${error ? 'has-error' : ''}`}
        type={type}
        name={name}
        value={value ?? ''}
        onChange={onChange}
        placeholder={placeholder || ''}
        required={required}
        step={computedStep}
        {...inputProps}
      />
      {error && <span className="form-field-error">{error}</span>}
      {helper && !error && <span className="form-field-helper">{helper}</span>}
    </div>
  )
}
