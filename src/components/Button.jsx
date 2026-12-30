/**
 * Unified reusable Button component for Tricon.
 * Variants: primary | secondary | outline | ghost | danger | success
 * Sizes: sm | md | lg
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  iconOnly = false,
  block = false,
  type = 'button',
  className = '',
  ...rest
}) {
  const classes = [
    'ui-btn',
    `ui-btn-${variant}`,
    `ui-btn-${size}`,
    iconOnly ? 'ui-btn-icon' : '',
    block ? 'ui-btn-block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button type={type} className={classes} disabled={disabled || loading} {...rest}>
      {loading && <span className="ui-btn-spin" aria-hidden="true" />}
      {children}
    </button>
  )
}
