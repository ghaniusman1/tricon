// MOCK DATA ONLY. Nothing outside src/api/ should import this file — the .NET API replaces it later.
// Placeholder photos (picsum); replace with real product photos from the API.
const img = (seed, w = 600, h = 600) => `https://picsum.photos/seed/${seed}/${w}/${h}`

const baseCategories = [
  { name: "Women's Clothing", icon: '👗', sizes: true },
  { name: "Men's Clothing", icon: '👔', sizes: true },
  { name: 'Phones & Telecom', icon: '📱' },
  { name: 'Computer & Office', icon: '💻' },
  { name: 'Consumer Electronics', icon: '🎧' },
  { name: 'Jewelry & Watches', icon: '⌚' },
  { name: 'Home & Garden', icon: '🏡' },
  { name: 'Bags & Shoes', icon: '👜', sizes: true },
  { name: 'Toys & Hobbies', icon: '🧸' },
  { name: 'Sports & Outdoors', icon: '⚽' },
  { name: 'Beauty & Health', icon: '💄' },
  { name: 'Automobiles', icon: '🚗' },
]

// slug: "Women's Clothing" -> "womens-clothing" (clean, readable URLs)
const slugify = (s) => s.toLowerCase().replace(/['’]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const categories = baseCategories.map((c) => ({ ...c, slug: slugify(c.name) }))

const colorPool = [
  { name: 'Black', hex: '#111' },
  { name: 'White', hex: '#f1f1f1' },
  { name: 'Blue', hex: '#3b82c4' },
  { name: 'Red', hex: '#e03e3e' },
  { name: 'Green', hex: '#4c9a62' },
]

// [title, category, price, originalPrice, rating, sold]
const raw = [
  ['Wireless Bluetooth 5.3 Earbuds with Noise Cancelling', 'Consumer Electronics', 12.99, 29.99, 4.7, 18420],
  ['Smart Watch Men Women Fitness Tracker Heart Rate AMOLED', 'Jewelry & Watches', 24.5, 59.0, 4.6, 9210],
  ['Portable Mini Bluetooth Speaker Waterproof Outdoor', 'Consumer Electronics', 9.8, 21.0, 4.5, 12650],
  ['Ladies High Waist Wide Leg Denim Jeans Casual', "Women's Clothing", 15.99, 32.0, 4.6, 7340],
  ['Summer Floral Long Dress Women Boho Beach Sundress', "Women's Clothing", 11.49, 26.0, 4.5, 5120],
  ['Oversized Cotton T-Shirt Men Streetwear Loose Fit', "Men's Clothing", 6.99, 14.99, 4.7, 22800],
  ['Men Casual Slim Fit Zip Hoodie Autumn Winter', "Men's Clothing", 17.9, 38.0, 4.6, 4390],
  ['Fast Charging USB-C Cable 100W 2m Braided', 'Phones & Telecom', 2.49, 6.99, 4.8, 51200],
  ['65W GaN Fast Charger Dual Port PD Adapter', 'Phones & Telecom', 13.2, 27.5, 4.7, 8730],
  ['Phone Case Shockproof Clear Cover for Smartphones', 'Phones & Telecom', 1.99, 5.49, 4.4, 33100],
  ['Mechanical Gaming Keyboard RGB Backlit Hot-swappable', 'Computer & Office', 28.0, 64.0, 4.7, 6120],
  ['Ergonomic Wireless Mouse 2.4G Silent Click', 'Computer & Office', 5.9, 13.0, 4.6, 19780],
  ['Laptop Backpack Anti-Theft Waterproof USB Charging', 'Bags & Shoes', 16.8, 36.0, 4.7, 7480],
  ['Running Sneakers Lightweight Breathable Sport Shoes', 'Bags & Shoes', 21.5, 49.0, 4.5, 11250],
  ['Genuine Leather Crossbody Bag Women Small Handbag', 'Bags & Shoes', 18.9, 44.0, 4.6, 3890],
  ['Stainless Steel Insulated Water Bottle 750ml', 'Sports & Outdoors', 7.5, 16.0, 4.8, 15400],
  ['Non-Slip Yoga Mat 6mm Eco-Friendly with Strap', 'Sports & Outdoors', 10.9, 24.0, 4.7, 8650],
  ['Adjustable Dumbbell Set Home Gym Workout', 'Sports & Outdoors', 34.0, 79.0, 4.6, 2740],
  ['LED Desk Lamp Touch Dimming USB Eye Protection', 'Home & Garden', 8.7, 19.0, 4.7, 10320],
  ['Ceramic Coffee Mug Set of 4 Nordic Style', 'Home & Garden', 14.3, 31.0, 4.6, 4580],
  ['Scented Soy Candle Lavender Relaxing Home Decor', 'Home & Garden', 3.99, 9.99, 4.5, 9120],
  ['Building Blocks Creative City Set Kids Toy 600pcs', 'Toys & Hobbies', 12.5, 28.0, 4.8, 6670],
  ['RC Drone 4K HD Camera Foldable for Beginners', 'Toys & Hobbies', 39.9, 99.0, 4.4, 2310],
  ['Vitamin C Face Serum Hydrating Anti-Aging 30ml', 'Beauty & Health', 4.8, 12.0, 4.6, 27300],
  ['Electric Facial Cleansing Brush Waterproof', 'Beauty & Health', 9.4, 22.0, 4.5, 5890],
  ['Car Phone Holder Magnetic Dashboard Mount', 'Automobiles', 3.2, 8.5, 4.7, 24600],
  ['Car Vacuum Cleaner Portable Cordless Mini', 'Automobiles', 15.5, 35.0, 4.5, 3560],
  ['Stainless Steel Quartz Watch Minimalist Men', 'Jewelry & Watches', 19.0, 48.0, 4.6, 4120],
  ['925 Silver Pendant Necklace Women Jewelry Gift', 'Jewelry & Watches', 6.5, 17.0, 4.7, 8830],
  ['Wireless Charging Pad 15W Qi Fast Charger', 'Phones & Telecom', 5.6, 14.0, 4.6, 13270],
]

export const products = raw.map(([title, category, price, oldPrice, rating, sold], i) => {
  const id = i + 1
  const cat = categories.find((c) => c.name === category)
  return {
    id, title, category, categorySlug: cat?.slug, price, oldPrice, rating, sold,
    discount: Math.round((1 - price / oldPrice) * 100),
    reviews: Math.round(sold * 0.18),
    stock: 120 + ((id * 37) % 900), // demo number; later comes from the .NET API
    colors: colorPool.slice(0, 3 + (id % 3)),
    sizes: cat?.sizes ? ['S', 'M', 'L', 'XL', '2XL'] : null,
    freeShipping: id % 4 !== 0,
    image: img(`tricon-${id}-1`, 400, 400),
    images: [1, 2, 3, 4, 5].map((n) => img(`tricon-${id}-${n}`, 800, 800)),
    description:
      'Quality product from Tricon Official Store. Carefully inspected before shipping, made with durable materials and backed by Tricon Buyer Protection. 30-day easy returns.',
    specs: [
      ['Brand', 'Tricon'],
      ['Origin', 'Mainland China'],
      ['Model Number', `TR-${1000 + id}`],
      ['Warranty', '12 months'],
      ['Package', '1 x Product, 1 x User Manual'],
    ],
  }
})

