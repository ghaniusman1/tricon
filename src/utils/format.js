// Pure UI helpers (no data, no API) — safe to keep when the .NET backend arrives.

export const money = (n) => `US $${Number(n).toFixed(2)}`

// 18250 -> "18K+", 9200 -> "9.2K+"
export const sold = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.0', '')}K+` : `${n}`)

// category link: '' -> all products
export const catHref = (slug) => (slug ? `/products?cat=${slug}` : '/products')
