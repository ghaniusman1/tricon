# API INTEGRATION — Tricon

## Base URL
`http://localhost:5136/api` (`.env` `VITE_API_URL`); frontend on `http://localhost:5173`; CORS policy `ViteDev` allows `localhost:5173`.

## Transport Layer (`src/api/client.js`)
- `http(path, opts)` fetch wrapper
- Bearer token from `localStorage` (`tricon-token`) via `getToken()`
- 401 clears token only for non-auth paths (prevents logout loop on /auth endpoints)
- Returns parsed JSON; throws on non-ok with message

## Endpoint Inventory

### Catalog (public)
| Method | Path | Frontend function | Status |
|--------|------|-------------------|--------|
| GET | `/categories` | `getCategories()` | Integrated |
| GET | `/banners` | `getBanners()` | Integrated |
| GET | `/products?q=&category=&sort=&deal=&free=` | `getProducts({})` | Integrated |
| GET | `/products/{id}` | `getProduct(id)` | Integrated |
| GET | `/products/slug/{slug}` | `getProductBySlug(slug)` | Integrated (SEO) |
| GET | `/products/{id}/related?limit=` | `getRelatedProducts(id, limit)` | Integrated |
| GET | `/products/{id}/reviews` | `getProductReviews(id)` | Integrated |
| POST | `/products/{id}/reviews` | `createReview(id, review)` | Integrated |

### Coupons
| Method | Path | Frontend function | Status |
|--------|------|-------------------|--------|
| GET | `/coupons` | `getCoupons()` | Integrated |
| POST | `/coupons/apply {code, subtotal}` | `applyCoupon(code, subtotal)` | Integrated |

### Orders
| Method | Path | Frontend function | Status |
|--------|------|-------------------|--------|
| POST | `/orders {customer, payment, couponCode, items}` | `placeOrder({})` | Integrated |
| GET | `/orders` (my orders) | `getMyOrders()` | Integrated |
| GET | `/orders/{id}` | `getOrder(id)` | Integrated (order detail page) |
| GET | `/admin/orders` | `getAdminOrders()` | Integrated |
| GET | `/admin/orders/{id}` | `getAdminOrder(id)` | Integrated |
| PUT | `/admin/orders/{id}/status {status}` | `setOrderStatus(id, status)` | Integrated |

### Auth
| Method | Path | Frontend function | Status |
|--------|------|-------------------|--------|
| POST | `/auth/register` | `register({})` | Integrated |
| POST | `/auth/login` | `login({})` | Integrated |
| GET | `/auth/me` | `getMe()` | Integrated (session restore) |
| POST | `/auth/social` | `socialLogin(provider, idToken)` | API only, no UI |
| — | logout (clear token) | `logout()` | Integrated |

### Admin
| Method | Path | Frontend function | Status |
|--------|------|-------------------|--------|
| GET | `/admin/users` | `getAdminUsers()` | Integrated |
| PUT | `/admin/users/{id}/role {role}` | `setUserRole(id, role)` | Integrated |
| GET | `/admin/products` | `getAdminProducts()` | Integrated |
| POST | `/admin/products` | `createAdminProduct(product)` | Integrated |
| PUT | `/admin/products/{id}` | `updateAdminProduct(id, product)` | Integrated |
| DELETE | `/admin/products/{id}` | `deleteAdminProduct(id)` | Integrated |
| GET | `/admin/categories` | `getAdminCategories()` | Integrated |
| POST | `/admin/categories` | `createAdminCategory(cat)` | Integrated |
| PUT | `/admin/categories/{id}` | `updateAdminCategory(id, cat)` | Integrated |
| DELETE | `/admin/categories/{id}` | `deleteAdminCategory(id)` | Integrated |
| GET | `/admin/coupons` | `getAdminCoupons()` | Integrated |
| POST | `/admin/coupons` | `createAdminCoupon(c)` | Integrated |
| PUT | `/admin/coupons/{id}` | `updateAdminCoupon(id, c)` | Integrated |
| DELETE | `/admin/coupons/{id}` | `deleteAdminCoupon(id)` | Integrated |
| GET | `/admin/banners` | `getAdminBanners()` | Integrated |
| POST | `/admin/banners` | `createAdminBanner(b)` | Integrated |
| PUT | `/admin/banners/{id}` | `updateAdminBanner(id, b)` | Integrated |
| DELETE | `/admin/banners/{id}` | `deleteAdminBanner(id)` | Integrated |
| GET | `/admin/reviews` | `getAdminReviews()` | Integrated |
| DELETE | `/admin/reviews/{id}` | `deleteAdminReview(id)` | Integrated |

### Settings
| Method | Path | Frontend function | Status |
|--------|------|-------------------|--------|
| GET | `/settings` | `getSettings()` | Integrated (public + SettingsContext) |
| GET | `/settings/{key}` | `getSetting(key)` | Available, not wired to UI |
| PUT | `/settings` (bulk) | `updateSettings(updates)` | Integrated (Admin settings tab) |
| PUT | `/settings/{key}` | `updateSetting(key, {...})` | Available |

## Authorization Notes
- Admin endpoints (`/admin/*`) require `Admin` role (JWT).
- Order endpoints (`/orders`, `/orders/{id}`) enforce ownership: owner or Admin only.
- Settings write requires `Admin` role; settings read is public.

## Response Mapping Notes
- Products list returns `{ items, total }` — paginated server-side.
- Product write uses `ColorsJson`/`SizesJson` JSON strings; frontend serializes from ColorManager/SizeManager.
- Review submission recomputes product `Rating`/`Reviews` aggregate on the server.
- Order `PaymentMethod` persisted on place and returned in detail responses.

## Blocker
Backend cannot run due to WDAC blocking `Tricon.Api.dll` (0x800711C7). All API integration is code-verified (compiles, routes match controllers) but not runtime-tested. Earlier session verified settings/products/login endpoints returned 200 before WDAC block.
