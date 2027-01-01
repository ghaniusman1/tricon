// MOCK DATA ONLY. Nothing outside src/api/ should import this file — the .NET API replaces it later.
import { products } from './products.js'

export const ORDER_STAGES = ['Order placed', 'Packed', 'Shipped', 'Out for delivery', 'Delivered']

const CARRIERS = ['USPS', 'UPS', 'FedEx', 'DHL Express']
const CITIES = [
  ['Los Angeles', 'CA'], ['Houston', 'TX'], ['Chicago', 'IL'], ['Miami', 'FL'], ['Seattle', 'WA'], ['New York', 'NY'],
]
const HUBS = ['Guangzhou sorting center', 'Hong Kong export hub', 'Los Angeles international gateway', 'Regional distribution center']

const DAY = 86400000
const at = (start, days, hour) => new Date(start + days * DAY + hour * 3600000).toISOString()

/** "#482193", "TRC-482193", "482193" -> 482193; anything else -> null */
export const parseOrderNo = (raw) => {
  const m = String(raw).trim().toUpperCase().replace(/^#|^TRC-?/, '')
  return /^\d{6}$/.test(m) ? Number(m) : null
}

/** Same number always gives the same demo order, so links like /track-order?order=482193 are stable. */
export function buildDemoOrder(no) {
  const stage = no % ORDER_STAGES.length // 0..4 = index of the latest reached stage
  const [city, state] = CITIES[no % CITIES.length]
  const carrier = CARRIERS[no % CARRIERS.length]
  const placed = Date.now() - (stage * 2 + 1) * DAY - (no % 10) * 3600000

  const items = [0, 1, 2].slice(0, 1 + (no % 3)).map((k) => {
    const p = products[(no + k * 7) % products.length]
    return { id: p.id, title: p.title, image: p.image, price: p.price, qty: 1 + ((no + k) % 2) }
  })
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0)
  const shipping = subtotal >= 10 ? 0 : 2.99

  // newest first, only the events that already happened
  const all = [
    { stage: 0, title: 'Order placed', place: 'Tricon online store', time: at(placed, 0, 0) },
    { stage: 0, title: 'Payment confirmed', place: 'Tricon online store', time: at(placed, 0, 1) },
    { stage: 1, title: 'Packed and ready to ship', place: 'Tricon warehouse', time: at(placed, 1, 3) },
    { stage: 2, title: `Handed over to ${carrier}`, place: HUBS[0], time: at(placed, 2, 2) },
    { stage: 2, title: 'In transit', place: HUBS[1], time: at(placed, 3, 5) },
    { stage: 2, title: 'Arrived in the US, customs cleared', place: HUBS[2], time: at(placed, 4, 8) },
    { stage: 3, title: 'Out for delivery', place: `${city}, ${state}`, time: at(placed, 6, 7) },
    { stage: 4, title: 'Delivered — left at front door', place: `${city}, ${state}`, time: at(placed, 6, 15) },
  ]

  return {
    id: no,
    stage,
    status: ORDER_STAGES[stage],
    placedAt: at(placed, 0, 0),
    eta: stage === 4 ? at(placed, 6, 15) : at(placed, 7, 0),
    carrier,
    trackingNo: `TR${String(no * 7919).padStart(10, '0')}US`,
    address: { name: 'Tricon customer', line: `${100 + (no % 800)} Market Street`, city, state, zip: String(90000 + (no % 9000)) },
    payment: no % 2 ? 'Cash on Delivery' : 'Visa •••• 4242',
    items,
    subtotal,
    shipping,
    total: subtotal + shipping,
    events: all.filter((e) => e.stage <= stage).reverse(),
    // one expected milestone per stage still to come (oldest first)
    upcoming: ORDER_STAGES.slice(stage + 1).map((title, k) => {
      const e = all.find((x) => x.stage === stage + 1 + k)
      return { title, place: e.place, time: e.time }
    }),
  }
}
