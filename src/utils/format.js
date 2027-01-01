// Pure UI helpers (no data, no API) — safe to keep when the .NET backend arrives.

export const money = (n) => `US $${Number(n).toFixed(2)}`

// 18250 -> "18K+", 9200 -> "9.2K+"
export const sold = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.0', '')}K+` : `${n}`)

// category link: '' -> all products
export const catHref = (slug) => (slug ? `/products?cat=${slug}` : '/products')

export function formatDate(value, settings = null) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  const tz = settings?.['site.timezone']?.trim() || undefined
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).formatToParts(d)
    const m = parts.find((p) => p.type === 'month')?.value || ''
    const day = parts.find((p) => p.type === 'day')?.value || ''
    const y = parts.find((p) => p.type === 'year')?.value || ''
    return `${day} ${m}, ${y}`
  } catch {
    return `${d.getDate()} ${d.toLocaleString('en-US', { month: 'short' })}, ${d.getFullYear()}`
  }
}

export function formatDateTime(value, settings = null) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  const tz = settings?.['site.timezone']?.trim() || undefined
  const datePart = formatDate(d, settings)
  try {
    const timePart = d.toLocaleTimeString('en-US', {
      timeZone: tz,
      hour: 'numeric',
      minute: '2-digit',
    })
    return `${datePart}, ${timePart}`
  } catch {
    return datePart
  }
}
