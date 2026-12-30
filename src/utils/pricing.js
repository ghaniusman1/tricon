export const normalizeTiers = (tiers) => {
  if (!Array.isArray(tiers)) return []
  return tiers
    .map((t) => ({ minQty: Number(t?.minQty), price: Number(t?.price) }))
    .filter((t) => Number.isFinite(t.minQty) && Number.isFinite(t.price))
    .sort((a, b) => a.minQty - b.minQty)
}

export const getUnitPrice = (basePrice, tiers, qty) => {
  const base = Number(basePrice)
  if (!Number.isFinite(base)) return 0
  if (!(Number(qty) > 0)) return base

  let best = base
  for (const t of normalizeTiers(tiers)) {
    if (Number(qty) >= t.minQty) best = t.price
    else break
  }
  return best
}

export const getLineTotal = (basePrice, tiers, qty) => getUnitPrice(basePrice, tiers, qty) * Number(qty)