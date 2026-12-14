/** − 1 + quantity stepper (Cart + Product page). */
export default function QtyStepper({ value, onChange, min = 1, max = Infinity }) {
  return (
    <div className="qty-box">
      <button type="button" aria-label="Decrease" onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <span>{value}</span>
      <button type="button" aria-label="Increase" onClick={() => onChange(Math.min(max, value + 1))}>+</button>
    </div>
  )
}
