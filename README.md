# Tricon — e-commerce frontend

React + Vite storefront for the Tricon brand (AliExpress-style home, products and product pages).
The backend will be **.NET**; for now all data is mock data.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build -> dist/
```

Node 18+ is required.

## Project structure

```
src/
  api/          <- the ONLY place the UI gets data from (mock now, .NET later)
    index.js      one function per endpoint (getProducts, getProduct, applyCoupon, placeOrder, login ...)
    client.js     http() helper + VITE_API_URL, mock delay
  data/         mock data used by src/api only (delete when the backend is live)
  components/   reusable UI (ShowcaseCard, ProductSection, CategoryList, Dropdown, CouponCard, Status ...)
  pages/        Home, Products, ProductDetail, Cart, Checkout, Signup
  context/      CartContext (cart in localStorage, stock limit rules)
  utils/        format.js (money, sold, catHref)
  hooks.js      useAsync, useCategories, useCountdown
  index.css     all styles (responsive)
```

## Rules for the team

- **Pages and components never import from `src/data`.** Call the functions in `src/api/index.js`
  (through `useAsync`) so loading and error states are handled the same way everywhere.
- Reuse components instead of copying markup: product card = `ShowcaseCard`, a section of cards = `ProductSection`,
  category list = `CategoryList`, select box = `Dropdown`, loading/error = `components/Status.jsx`.
- Prices and formatting go through `utils/format.js`.

## Connecting the .NET backend

1. Copy `.env.example` to `.env` and set `VITE_API_URL` (e.g. `https://localhost:7001/api`).
2. In `src/api/index.js` replace each mock body with `http(...)`. The expected endpoint is written above every function.
3. The server must re-check everything the browser sends: prices, **stock limits**, coupons and totals
   (the frontend checks are only for the user experience).

## Still mock / TODO

- Cart lives in `localStorage` (move to the API when login exists).
- Login has no token yet; Footer "Customer service / About" links are placeholders.
- "% claimed" in Flash Deals and the product reviews list are placeholder values.
- Product `stock` is a demo number (`src/data/products.js`) — it must come from the API.
