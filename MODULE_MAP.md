# MODULE MAP — Tricon

Status key: NOT STARTED | IN PROGRESS | IMPLEMENTED | TESTED AND PASSED | BLOCKED

| Module | Frontend | Backend | API Integration | Database | Business Logic | Testing |
|--------|----------|---------|-----------------|----------|----------------|---------|
| Auth (register/login/me) | IMPLEMENTED | IMPLEMENTED | INTEGRATED | — | JWT + Identity roles | — |
| Products (list/detail/slug/related) | IMPLEMENTED | IMPLEMENTED | INTEGRATED | — | server-side filter/sort | — |
| Product images/colors/sizes | IMPLEMENTED | IMPLEMENTED | INTEGRATED | ColorsJson/SizesJson | variation selection | — |
| Categories (CRUD) | IMPLEMENTED | IMPLEMENTED | INTEGRATED | — | — | — |
| Banners (CRUD + public list) | IMPLEMENTED | IMPLEMENTED | INTEGRATED | — | — | — |
| Coupons (CRUD + apply) | IMPLEMENTED | IMPLEMENTED | INTEGRATED | — | min order, percentage/fixed | — |
| Orders (place/my/single) | IMPLEMENTED | IMPLEMENTED | INTEGRATED | Order, OrderItem | server re-price, stock deduct | — |
| Admin orders list + status | IMPLEMENTED | IMPLEMENTED | INTEGRATED | — | status transitions | — |
| Admin order detail | IMPLEMENTED | IMPLEMENTED | INTEGRATED | — | items, payment, address | — |
| Users/Roles | IMPLEMENTED | IMPLEMENTED | INTEGRATED | — | role change | — |
| Reviews (public list) | IMPLEMENTED | IMPLEMENTED | INTEGRATED | ProductReview | rating aggregation | — |
| Review submission | IMPLEMENTED | IMPLEMENTED | INTEGRATED | — | validation, duplicate guard | — |
| Settings | IMPLEMENTED | IMPLEMENTED | INTEGRATED | AppSettings | idempotent seeding | — |
| Cart (localStorage) | IMPLEMENTED | — | — | — | stock-aware qty | — |
| Checkout | IMPLEMENTED | — | INTEGRATED | — | coupon, payment methods | — |
| Profile (orders list) | IMPLEMENTED | IMPLEMENTED | INTEGRATED | — | ownership | — |
| Profile order detail | IMPLEMENTED | IMPLEMENTED | INTEGRATED | — | client + server ownership | — |
| SEO slug URLs | IMPLEMENTED | IMPLEMENTED | INTEGRATED | Product.Slug | — | — |
| Social login | STUB (API only) | IMPLEMENTED | NOT INTEGRATED | — | — | — |

## Dependencies Between Modules
Products → Categories → Inventory(stock) → Orders → Customers → Coupons → Reviews → Reports(stats)

## Missing / Not Implemented
- Social login UI (API endpoint exists, no frontend button) — optional, not required by existing models
- Refund workflow — not supported by existing models/endpoints
- Order cancellation — not supported by existing models/endpoints (status only)
- Admin product image upload (file) — Image is a URL string field, no file upload endpoint
- Brands — not in existing models; not invented
