// The ONLY file the UI imports data from. Each function documents the endpoint the .NET API exposes.
// All functions now call http(...) from ./client.js; mock data is no longer used.
import { http, setToken, clearToken, getToken } from './client.js'

export { setToken, clearToken, getToken }

// ---------- Catalog ----------

/** GET /categories  ->  [{ slug, name, icon, sizes }] */
export const getCategories = () => http('/categories')

/** GET /brands  ->  [{ id, name, slug, logoUrl, description }] */
export const getPublicBrands = () => http('/brands')
export const getPublicBrand = (slug) => http(`/brands/${encodeURIComponent(slug)}`)

/** GET /banners  ->  [{ id, background, title, subtitle, ctaLabel, ctaUrl }] */
export const getBanners = () => http('/banners')

/**
 * GET /products?q=&category=&brand=&sort=&deal=&free=&page=&pageSize=
 * sort: '' | 'sold' | 'low' | 'high' | 'new' | 'discount'
 * ->  { items: Product[], total: number, page: number, pageSize: number, totalPages: number }
 */
export function getProducts({ q = '', category = '', brand = '', sort = '', deal = false, free = false, hot = false, featured = false, isNew = false, minPrice = '', maxPrice = '', inStock = false, minRating = '', page = 1, pageSize = 20 } = {}) {
  return http('/products', {
    params: {
      q,
      category: category || undefined,
      brand: brand || undefined,
      sort,
      deal,
      free,
      hot: hot || undefined,
      featured: featured || undefined,
      isNew: isNew || undefined,
      minPrice: minPrice !== '' ? minPrice : undefined,
      maxPrice: maxPrice !== '' ? maxPrice : undefined,
      inStock: inStock || undefined,
      minRating: minRating !== '' ? minRating : undefined,
      page,
      pageSize,
    },
  })
}

/** GET /products/{id}  ->  Product | null (404) */
export const getProduct = (id) => http(`/products/${id}`)

/** GET /products/slug/{slug}  ->  Product | null (SEO URL) */
export const getProductBySlug = (slug) => http(`/products/slug/${slug}`)

/** GET /products/{id}/related?limit=  ->  Product[] */
export function getRelatedProducts(id, limit = 5) {
  return http(`/products/${id}/related`, { params: { limit } })
}

/** GET /products/{id}/reviews  ->  Review[] */
export const getProductReviews = (id) => http(`/products/${id}/reviews`)

/** POST /products/{id}/reviews  { displayName, rating, body }  ->  Review */
export const createReview = (id, review) => http(`/products/${id}/reviews`, { method: 'POST', body: review })

/** POST /products/{id}/reviews/image  ->  { imageUrl } */
export async function uploadReviewImage(productId, file) {
  const form = new FormData()
  form.append('file', file)
  return http(`/products/${productId}/reviews/image`, { method: 'POST', body: form })
}

/** GET /shipping/calculate?state=&subtotal=  ->  { shippingCost, zoneName, isFreeZone } */
export const calculateShipping = (state, subtotal) =>
  http(`/shipping/calculate?state=${encodeURIComponent(state || '')}&subtotal=${encodeURIComponent(subtotal || 0)}`)

// ---------- Product Images (Admin) ----------

/** POST /admin/products/{id}/images  multipart/form-data  ->  { images: [{ id, url, isPrimary, sortOrder }] } */
export async function uploadProductImages(id, files) {
  const form = new FormData()
  for (const f of files) form.append('files', f)
  return http(`/admin/products/${id}/images`, { method: 'POST', body: form })
}

/** DELETE /admin/products/{id}/images/{imageId}  ->  204 */
export const deleteProductImage = (id, imageId) =>
  http(`/admin/products/${id}/images/${imageId}`, { method: 'DELETE' })

/** PUT /admin/products/{id}/images/reorder  [{ imageId, sortOrder }]  ->  { message } */
export const reorderProductImages = (id, items) =>
  http(`/admin/products/${id}/images/reorder`, { method: 'PUT', body: items })

/** PUT /admin/products/{id}/images/{imageId}/primary  ->  { message } */
export const setPrimaryProductImage = (id, imageId) =>
  http(`/admin/products/${id}/images/${imageId}/primary`, { method: 'PUT' })

/** GET /admin/products/{id}/images  ->  [{ id, url, isPrimary, sortOrder, createdAt }] */
export const getAdminProductImages = (id) => http(`/admin/products/${id}/images`)

// ---------- Coupons ----------

/** GET /coupons  ->  [{ code, label, min }] */
export const getCoupons = () => http('/coupons')

/** POST /coupons/apply { code, subtotal, items }  ->  { coupon, discount, freeShipping } */
export function applyCoupon(code, subtotal, items = []) {
  return http('/coupons/apply', {
    method: 'POST',
    body: {
      code,
      subtotal,
      items: items.map((i) => ({ productId: i.productId ?? i.id, qty: i.qty, unitPrice: i.price })),
    },
  })
}

// ---------- Orders ----------

/**
 * POST /orders { customer, payment, couponCode, items: [{ productId, size, color, qty }] }
 * ->  { id, total }
 */
export function placeOrder({ customer, payment, couponCode, items }) {
  return http('/orders', {
    method: 'POST',
    body: {
      customer,
      payment: { Method: payment },
      couponCode,
      items: items.map((i) => ({ productId: i.productId ?? i.id, size: i.size, color: i.color, qty: i.qty })),
    },
  })
}

/** GET /orders  ->  current user's orders  (requires auth) */
export const getMyOrders = () => http('/orders')

/** GET /orders/{id}  ->  single order  (requires auth) */
export const getOrder = (id) => http(`/orders/${id}`)

/** POST /payments/stripe/create-checkout-session { orderId }  ->  { checkoutUrl, sessionId } */
export const createCheckoutSession = (orderId) => http('/payments/stripe/create-checkout-session', { method: 'POST', body: { orderId } })

/** GET /payments/stripe/status/{orderId}  ->  { orderId, paymentMethod, paymentStatus, paidAt } */
export const getPaymentStatus = (orderId) => http(`/payments/stripe/status/${orderId}`)

// ---------- Auth ----------

/** POST /auth/register { name, email, password }  ->  { token, name, email, role } */
export async function register({ name, email, password }) {
  const res = await http('/auth/register', { method: 'POST', body: { name, email, password } })
  if (res.token) setToken(res.token)
  return res
}

/** POST /auth/login { email, password }  ->  { token, name, email, role } */
export async function login({ email, password }) {
  const res = await http('/auth/login', { method: 'POST', body: { email, password } })
  if (res.token) setToken(res.token)
  return res
}

/** GET /auth/me  ->  { name, email, role }  (requires auth) */
export const getMe = () => http('/auth/me')

/** POST /auth/logout  ->  clears stored token */
export const logout = () => {
  clearToken()
}

/** POST /auth/forgot-password { email } -> { message }
 *  Always returns a generic message that does not reveal account existence. */
export async function forgotPassword(email) {
  return http('/auth/forgot-password', { method: 'POST', body: { email } })
}

/** POST /auth/reset-password { token, newPassword } -> { message } */
export async function resetPassword(token, newPassword) {
  return http('/auth/reset-password', { method: 'POST', body: { token, newPassword } })
}

/** POST /auth/social { provider: 'google' | 'facebook' }  ->  { token, name, email, role } */
export async function socialLogin(provider, idToken) {
  const res = await http('/auth/social', { method: 'POST', body: { provider, idToken } })
  if (res.token) setToken(res.token)
  return res
}

// ---------- Admin (requires Admin role) ----------

/** GET /admin/users  ->  [{ id, fullName, email, createdAt, isLocked, roles }] */
export const getAdminUsers = () => http('/admin/users')
export const createAdminUser = (u) => http('/admin/users', { method: 'POST', body: u })
export const updateAdminUser = (id, u) => http(`/admin/users/${id}`, { method: 'PUT', body: u })
export const deleteAdminUser = (id) => http(`/admin/users/${id}`, { method: 'DELETE' })

/** PUT /admin/users/{id}/role  { role }  ->  { message } */
export const setUserRole = (id, role) => http(`/admin/users/${id}/role`, { method: 'PUT', body: { role } })

/** Roles (Admin) */
export const getAdminRoles = () => http('/admin/roles')
export const createAdminRole = (name) => http('/admin/roles', { method: 'POST', body: { name } })
export const deleteAdminRole = (id) => http(`/admin/roles/${id}`, { method: 'DELETE' })

/** GET /admin/orders  ->  all orders */
export const getAdminOrders = () => http('/admin/orders')

/** GET /admin/orders/{id} -> full order detail (items, address, payment, coupon) */
export const getAdminOrder = (id) => http(`/admin/orders/${id}`)

/** PUT /admin/orders/{id}/status  { status }  ->  { message } */
export const setOrderStatus = (id, status, carrier = null, trackingNumber = null) =>
  http(`/admin/orders/${id}/status`, { method: 'PUT', body: { status, carrier, trackingNumber } })

/** GET /admin/products  ->  all products (unpaginated admin view) */
export const getAdminProducts = () => http('/admin/products')

/** POST /admin/products  ->  create product */
export const createAdminProduct = (product) => http('/admin/products', { method: 'POST', body: product })

/** PUT /admin/products/{id}  ->  update product */
export const updateAdminProduct = (id, product) => http(`/admin/products/${id}`, { method: 'PUT', body: product })

/** DELETE /admin/products/{id}  ->  delete product */
export const deleteAdminProduct = (id) => http(`/admin/products/${id}`, { method: 'DELETE' })

/** GET /admin/categories  ->  all categories */
export const getAdminCategories = () => http('/admin/categories')

/** POST /admin/categories  ->  create category */
export const createAdminCategory = (cat) => http('/admin/categories', { method: 'POST', body: cat })

/** PUT /admin/categories/{id}  ->  update category */
export const updateAdminCategory = (id, cat) => http(`/admin/categories/${id}`, { method: 'PUT', body: cat })

/** DELETE /admin/categories/{id}  ->  delete category */
export const deleteAdminCategory = (id) => http(`/admin/categories/${id}`, { method: 'DELETE' })

export const bulkDeleteAdminProducts = (ids) =>
  http('/admin/products/bulk-delete', { method: 'POST', body: { ids } })

export const bulkToggleProductFreeShipping = (productIds, freeShipping) =>
  http('/admin/products/bulk-free-shipping', { method: 'PUT', body: { productIds, freeShipping } })

export const bulkDeleteAdminCategories = (ids) =>
  http('/admin/categories/bulk-delete', { method: 'POST', body: { ids } })

export const bulkCouponAction = (ids, action) =>
  http('/admin/coupons/bulk-action', { method: 'PUT', body: { ids, action } })

export const bulkReviewAction = (ids, action) =>
  http('/admin/reviews/bulk-action', { method: 'PUT', body: { ids, action } })

/** POST /admin/categories/{id}/image  multipart/form-data  ->  { imageUrl } */
export async function uploadCategoryImage(id, file) {
  const form = new FormData()
  form.append('file', file)
  return http(`/admin/categories/${id}/image`, { method: 'POST', body: form })
}

/** POST /admin/upload-image  multipart/form-data  ->  { url } */
export async function uploadAdminImage(file) {
  const form = new FormData()
  form.append('file', file)
  return http('/admin/upload-image', { method: 'POST', body: form })
}

/** DELETE /admin/categories/{id}/image  ->  204 */
export const deleteCategoryImage = (id) => http(`/admin/categories/${id}/image`, { method: 'DELETE' })

/** GET /admin/coupons  ->  all coupons */
export const getAdminCoupons = () => http('/admin/coupons')

/** POST /admin/coupons  ->  create coupon */
export const createAdminCoupon = (c) => http('/admin/coupons', { method: 'POST', body: c })

/** PUT /admin/coupons/{id}  ->  update coupon */
export const updateAdminCoupon = (id, c) => http(`/admin/coupons/${id}`, { method: 'PUT', body: c })

/** DELETE /admin/coupons/{id}  ->  delete coupon */
export const deleteAdminCoupon = (id) => http(`/admin/coupons/${id}`, { method: 'DELETE' })

/** GET /admin/banners  ->  all banners */
export const getAdminBanners = () => http('/admin/banners')

/** POST /admin/banners  ->  create banner */
export const createAdminBanner = (b) => http('/admin/banners', { method: 'POST', body: b })

/** PUT /admin/banners/{id}  ->  update banner */
export const updateAdminBanner = (id, b) => http(`/admin/banners/${id}`, { method: 'PUT', body: b })

/** DELETE /admin/banners/{id}  ->  delete banner */
export const deleteAdminBanner = (id) => http(`/admin/banners/${id}`, { method: 'DELETE' })

/** GET /admin/reviews  ->  all reviews */
export const getAdminReviews = () => http('/admin/reviews')

/** DELETE /admin/reviews/{id}  ->  delete review */
export const deleteAdminReview = (id) => http(`/admin/reviews/${id}`, { method: 'DELETE' })

/** PUT /admin/reviews/{id}/approve */
export const approveAdminReview = (id) => http(`/admin/reviews/${id}/approve`, { method: 'PUT' })

/** PUT /admin/reviews/{id}/reject */
export const rejectAdminReview = (id) => http(`/admin/reviews/${id}/reject`, { method: 'PUT' })

/** GET /admin/reports */
export const getAdminReports = (params = {}) => {
  const qs = new URLSearchParams()
  if (params.from) qs.set('from', params.from)
  if (params.to) qs.set('to', params.to)
  const q = qs.toString()
  return http(`/admin/reports${q ? `?${q}` : ''}`)
}

/** GET / PUT /admin/role-permissions */
export const getRolePermissions = () => http('/admin/role-permissions')
export const saveRolePermissions = (perms) => http('/admin/role-permissions', { method: 'PUT', body: perms })

/** PUT /admin/orders/bulk-status */
export const bulkUpdateOrderStatus = (orderIds, status) => http('/admin/orders/bulk-status', { method: 'PUT', body: { orderIds, status } })

/** GET /admin/payments */
export const getAdminPayments = () => http('/admin/payments')

/** Order Management Actions */
export const updateOrderCustomer = (id, data) => http(`/admin/orders/${id}/customer`, { method: 'PUT', body: data })
export const resendOrderConfirmation = (id) => http(`/admin/orders/${id}/resend-confirmation`, { method: 'POST' })
export const refundAdminOrder = (id, reason = '') => http(`/admin/orders/${id}/refund`, { method: 'POST', body: { reason } })

/** Customer CRM */
export const getUserCrm = (id) => http(`/admin/users/${id}/crm`)
export const saveUserNotes = (id, notes) => http(`/admin/users/${id}/notes`, { method: 'PUT', body: { notes } })

/** Bulk Inventory */
export const bulkAdjustInventory = (body) => http('/admin/inventory/bulk-adjust', { method: 'POST', body })

/** Fulfillment & Shipments */
export const getFulfillmentOverview = (params = {}) => {
  const qs = new URLSearchParams()
  if (params.status) qs.set('status', params.status)
  if (params.from) qs.set('from', params.from)
  if (params.to) qs.set('to', params.to)
  const q = qs.toString()
  return http(`/admin/fulfillment${q ? `?${q}` : ''}`)
}
export const getOrderShipments = (orderId) => http(`/admin/fulfillment/orders/${orderId}/shipments`)
export const createOrderShipment = (orderId, data) => http(`/admin/fulfillment/orders/${orderId}/shipments`, { method: 'POST', body: data })
export const updateShipment = (shipmentId, data) => http(`/admin/fulfillment/shipments/${shipmentId}`, { method: 'PUT', body: data })
export const bulkUpdateFulfillment = (orderIds, fulfillmentStatus) =>
  http('/admin/fulfillment/bulk-status', { method: 'PUT', body: { orderIds, fulfillmentStatus } })

/** Email Center */
export const getEmailLogs = (status = 'all') => http(`/admin/emails/logs?status=${encodeURIComponent(status)}`)
export const getEmailTemplates = () => http('/admin/emails/templates')
export const sendTestEmail = (recipient) => http('/admin/emails/test', { method: 'POST', body: { recipient } })
export const retryEmailLog = (id) => http(`/admin/emails/logs/${id}/retry`, { method: 'POST' })

/** PUT /auth/profile & POST /auth/change-password */
export const updateProfile = (data) => http('/auth/profile', { method: 'PUT', body: data })
export const changePassword = (data) => http('/auth/change-password', { method: 'POST', body: data })

// ---------- Settings ----------

/** GET /api/settings  ->  all settings (public) */
export const getSettings = () => http('/settings')

/** GET /wishlist  ->  [{ id, productId, createdAt, product }] (requires auth) */
export const getWishlist = () => http('/wishlist')

/** POST /wishlist/{productId}  ->  { id, productId, createdAt } (requires auth) */
export const addToWishlist = (productId) => http(`/wishlist/${productId}`, { method: 'POST' })

/** DELETE /wishlist/{productId}  ->  204 (requires auth) */
export const removeFromWishlist = (productId) => http(`/wishlist/${productId}`, { method: 'DELETE' })

/** GET /wishlist/check/{productId}  ->  { inWishlist } (requires auth) */
export const checkWishlist = (productId) => http(`/wishlist/check/${productId}`)

/** PUT /api/settings  ->  bulk update settings (admin only) */
export const updateSettings = (updates) => http('/settings', { method: 'PUT', body: updates })
export const getServerConfig = () => http('/settings/server-config')
export const updateServerConfig = (payload) => http('/settings/server-config', { method: 'PUT', body: payload })

// ---------- Menus & CMS Pages ----------
export const getMenus = () => http('/menus')
export const getMenu = (location) => http(`/menus/${location}`)
export const createMenu = (m) => http('/menus', { method: 'POST', body: m })
export const updateMenu = (id, m) => http(`/menus/${id}`, { method: 'PUT', body: m })
export const deleteMenu = (id) => http(`/menus/${id}`, { method: 'DELETE' })

export const getPages = () => http('/pages')
export const getPage = (slug) => http(`/pages/${slug}`)
export const getAllPagesAdmin = () => http('/pages/admin/all')
export const createPage = (p) => http('/pages', { method: 'POST', body: p })
export const updatePage = (id, p) => http(`/pages/${id}`, { method: 'PUT', body: p })
export const deletePage = (id) => http(`/pages/${id}`, { method: 'DELETE' })

// ---------- Brands ----------
export const getBrands = () => http('/brands')
export const getAdminBrands = (includeDeleted = false) => http('/brands/admin', { params: { includeDeleted } })
export const createBrand = (b) => http('/brands', { method: 'POST', body: b })
export const updateBrand = (id, b) => http(`/brands/${id}`, { method: 'PUT', body: b })
export const deleteBrand = (id, reason, detachProducts = false) => http(`/brands/${id}`, { method: 'DELETE', params: { reason, detachProducts: detachProducts || undefined } })

/** PUT /admin/products/bulk-brand */
export const bulkAssignProductBrand = (productIds, brandId) =>
  http('/admin/products/bulk-brand', { method: 'PUT', body: { productIds, brandId } })
export const restoreBrand = (id) => http(`/brands/${id}/restore`, { method: 'POST' })

// ---------- Inventory & Stock Ledger ----------
export const getInventoryOverview = ({ q = '', lowOnly = false } = {}) => http('/admin/inventory', { params: { q, lowOnly } })
export const getStockMovements = ({ productId, limit = 100 } = {}) => http('/admin/inventory/movements', { params: { productId, limit } })
export const adjustInventoryStock = (payload) => http('/admin/inventory/adjust', { method: 'POST', body: payload })

// ---------- Audit Logs & Order Timeline ----------
export const getAuditLogs = (params = {}) => http('/admin/audit-logs', { params })
export const getOrderTimeline = (orderId) => http(`/admin/orders/${orderId}/timeline`)
export const addOrderNote = (orderId, payload) => http(`/admin/orders/${orderId}/notes`, { method: 'POST', body: payload })
export const updateOrderTracking = (orderId, payload) => http(`/admin/orders/${orderId}/tracking`, { method: 'PUT', body: payload })

// ---------- Order Tracking & Support ----------
export const trackOrder = (orderId, email) => http('/orders/track', { params: { orderId, email } })
export const submitSupport = (payload) => http('/support/submit', { method: 'POST', body: payload })
export const getAdminSupport = (params = {}) => http('/admin/support', { params })
export const updateAdminSupport = (id, payload) => http(`/admin/support/${id}`, { method: 'PUT', body: payload })
export const deleteAdminSupport = (id) => http(`/admin/support/${id}`, { method: 'DELETE' })
