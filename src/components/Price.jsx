import { money } from '../utils/format.js'

/** Current price + struck-through old price. `className` picks the card style. */
export default function Price({ price, oldPrice, className = '' }) {
  return (
    <div className={className}>
      <b>{money(price)}</b>
      {oldPrice > price && <s>{money(oldPrice)}</s>}
    </div>
  )
}
