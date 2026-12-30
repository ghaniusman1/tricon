export const SubmitButton = ({ children, loading, disabled, className, type = 'submit', onClick }) => {
  return (
    <button
      type={type}
      className={`btn-submit ${loading ? 'loading' : ''} ${className || ''}`}
      disabled={loading || disabled}
      onClick={onClick}
    >
      {loading && <span className="btn-spinner"></span>}
      {children}
    </button>
  )
}
