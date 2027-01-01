import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import AdminDashboard from '../pages/Admin.jsx'

const { getAdminProductsMock, updateAdminProductMock } = vi.hoisted(() => ({
  getAdminProductsMock: vi.fn(),
  updateAdminProductMock: vi.fn(),
}))

vi.mock('../api/index.js', () => ({
  getAdminProducts: getAdminProductsMock,
  updateAdminProduct: updateAdminProductMock,
  getAdminUsers: () => Promise.resolve([]),
  getAdminOrders: () => Promise.resolve([]),
  getAdminCategories: () => Promise.resolve([{ id: 1, slug: 'electronics', name: 'Electronics' }]),
  getAdminBrands: () => Promise.resolve([]),
  bulkAssignProductBrand: () => Promise.resolve({}),
  bulkDeleteAdminProducts: () => Promise.resolve({ deleted: 0, skipped: 0 }),
  bulkToggleProductFreeShipping: () => Promise.resolve({ updated: 0 }),
  bulkDeleteAdminCategories: () => Promise.resolve({ deleted: 0, skipped: 0 }),
  bulkCouponAction: () => Promise.resolve({ updated: 0 }),
  bulkReviewAction: () => Promise.resolve({ updated: 0 }),
  getAdminCoupons: () => Promise.resolve([]),
  getAdminBanners: () => Promise.resolve([]),
  getAdminReviews: () => Promise.resolve([]),
  getMenus: () => Promise.resolve([]),
  createMenu: () => Promise.resolve({}),
  updateMenu: () => Promise.resolve({}),
  deleteMenu: () => Promise.resolve(),
  getAllPagesAdmin: () => Promise.resolve([]),
  createPage: () => Promise.resolve({}),
  updatePage: () => Promise.resolve({}),
  deletePage: () => Promise.resolve(),
  getSettings: () => Promise.resolve({}),
  updateSettings: () => Promise.resolve(),
  getAdminOrder: () => Promise.resolve({}),
  setOrderStatus: () => Promise.resolve(),
  setUserRole: () => Promise.resolve(),
  createAdminProduct: () => Promise.resolve({}),
  deleteAdminProduct: () => Promise.resolve(),
  createAdminCategory: () => Promise.resolve({}),
  updateAdminCategory: () => Promise.resolve({}),
  deleteAdminCategory: () => Promise.resolve(),
  createAdminCoupon: () => Promise.resolve({}),
  updateAdminCoupon: () => Promise.resolve({}),
  deleteAdminCoupon: () => Promise.resolve(),
  createAdminBanner: () => Promise.resolve({}),
  updateAdminBanner: () => Promise.resolve({}),
  deleteAdminBanner: () => Promise.resolve(),
  deleteAdminReview: () => Promise.resolve(),
  getAdminProductImages: () => Promise.resolve([]),
  uploadProductImages: () => Promise.resolve({ images: [] }),
  deleteProductImage: () => Promise.resolve(),
  reorderProductImages: () => Promise.resolve(),
  setPrimaryProductImage: () => Promise.resolve(),
}))

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 1, name: 'Admin', role: 'Admin' }, isAdmin: true, isAuthenticated: true, loading: false, login: vi.fn(), logout: vi.fn() }),
  AuthProvider: ({ children }) => children,
}))

vi.mock('../context/SettingsContext.jsx', () => ({
  useSettings: () => ({ settings: {}, loading: false, updateSettings: vi.fn() }),
  SettingsProvider: ({ children }) => children,
}))

vi.mock('../context/ToastContext.jsx', () => ({
  useToast: () => ({ toasts: [], showSuccess: vi.fn(), showError: vi.fn(), showInfo: vi.fn(), showToast: vi.fn(), removeToast: vi.fn() }),
  ToastProvider: ({ children }) => children,
}))

const product = {
  id: 7, title: 'Test Widget', description: 'A widget', price: 19.99, oldPrice: 0, discount: 0,
  stock: 5, sold: 0, freeShipping: true, image: 'https://img/1.png', categorySlug: 'electronics',
  colors: [{ name: 'Red', hex: '#f00' }], sizes: ['S', 'M'],
  priceTiers: [{ minQty: 3, price: 15 }],
  images: [{ id: 1, url: 'https://img/1.png', isPrimary: true, sortOrder: 0 }],
}

afterEach(() => cleanup())

beforeEach(() => {
  getAdminProductsMock.mockReset()
  getAdminProductsMock.mockResolvedValue({ items: [product] })
  updateAdminProductMock.mockReset()
  updateAdminProductMock.mockResolvedValue(undefined)
})

const renderAdmin = () => render(
  <MemoryRouter initialEntries={['/admin?tab=products']}>
    <AdminDashboard />
  </MemoryRouter>,
)

describe('Admin product edit', () => {
  it('opens the edit modal populated with the product when Edit is clicked', async () => {
    renderAdmin()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Edit' }))[0])
    expect(await screen.findByText('Edit Product')).toBeInTheDocument()
    expect(await screen.findByDisplayValue('Test Widget')).toBeInTheDocument()
  })

  it('submits the edited product via PUT and reports success', async () => {
    renderAdmin()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Edit' }))[0])
    await screen.findByText('Edit Product')
    expect(await screen.findByText(/Update Product/)).toBeInTheDocument()
    fireEvent.submit(document.querySelector('form.admin-form-grid'))
    await waitFor(() => expect(updateAdminProductMock).toHaveBeenCalled())
    const [id, payload] = updateAdminProductMock.mock.calls[0]
    expect(id).toBe(7)
    expect(payload).toMatchObject({ id: 7, title: 'Test Widget' })
  })
})