# WORKFLOW MAP — Tricon

## Admin Workflows
1. **Login** → admin@tricon.com / Admin@123! → JWT token → isAdmin
2. **Dashboard** → view stats (revenue, orders, pending, customers, products, reviews) + recent orders + top products
3. **Products** → list → create (title, desc, price, old price, discount, stock, image, category slug, colors, sizes) → edit → delete (confirm) → view detail
4. **Categories** → list → create (name, icon, sizes) → edit → delete
5. **Orders** → list → change status (Pending/Processing/Shipped/Delivered/Cancelled) → view detail (items, address, payment, coupon)
6. **Users** → list → change role (Customer/Admin) → view detail
7. **Coupons** → list → create (code, label, min order, discount, type, active) → edit → delete
8. **Banners** → list → create (background, title, subtitle, CTA, sort order, active) → edit → delete
9. **Reviews** → list → delete
10. **Settings** → list all settings (grouped) → inline edit value → bulk save → success/error toast → persist → public site reflects changes

## Customer Workflows
1. **Browse** → products list → search/filter/sort → view product detail (slug `/p/:slug` or id `/product/:id`)
2. **Product detail** → gallery → select color/size → quantity (stock-limited) → add to cart / buy now
3. **Cart** → view items → update qty (stock-limited) → remove → checkout
4. **Checkout** → shipping address → payment (cod/card/paypal) → apply coupon → place order → order confirmation
5. **Profile** → my orders list → click order → order detail (items, total, payment, address, status)
6. **Review** → on product page → write review (name, 1-5 stars, body) → submit → review appears → product rating aggregates

## Cross-Module Flows
- Create category → create product with that category slug → product appears in storefront filtered by category
- Place order with coupon → coupon validated (min order) → discount applied → order total reduced → order in profile
- Admin updates order status → customer sees new status in profile order detail
- Admin updates settings (site title) → PublicLayout/Header/Footer/Home reflect new title on refresh
- Submit review → review appears on product page → product Rating/Reviews count updates

## Edge Cases Handled
- Empty cart → "Nothing to checkout"
- Out of stock → qty capped at available stock; "Max available" message
- Invalid coupon → error message shown
- Unauthorized order access → 403/404 handled, "not authorized" message
- Duplicate review submission → loading state disables submit button
- Missing order ID → "Order not found" page
- 401 on non-auth path → token cleared, session restored via getMe
