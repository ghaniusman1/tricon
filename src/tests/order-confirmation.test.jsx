import { render, screen } from '@testing-library/react'
import OrderConfirmation from '../components/OrderConfirmation.jsx'

const ORDER = {
  id: 1001,
  createdAt: '2026-12-25T10:00:00Z',
  paymentMethod: 'stripe',
  paymentStatus: 'Paid',
  customerEmail: 'buyer@example.com',
  customerName: 'Jane Buyer',
  subtotal: 44.98,
  discount: 5.00,
  couponCode: 'SAVE5',
  shippingCost: 0,
  total: 39.98,
  items: [
    { productId: 1, title: 'Widget', size: 'M', color: 'Red', qty: 2, unitPrice: 19.99, subtotal: 39.98, imageUrl: 'w.jpg' },
    { productId: 2, title: 'Gadget', size: '-', color: '-', qty: 1, unitPrice: 5.00, subtotal: 5.00, imageUrl: null },
  ],
}

describe('OrderConfirmation rendering', () => {
  it('renders order header with payment method badge', () => {
    render(<OrderConfirmation order={ORDER} />)
    expect(screen.getByText('Payment successful')).toBeInTheDocument()
    expect(screen.getByText(/#1001/)).toBeInTheDocument()
    const paidTexts = screen.getAllByText('Paid')
    expect(paidTexts.length).toBeGreaterThanOrEqual(1)
  })

  it('renders COD badge and note', () => {
    const { container } = render(<OrderConfirmation order={{ ...ORDER, paymentMethod: 'cod' }} />)
    // Use container.querySelector to avoid getByText multiple-matches
    const h2 = container.querySelector('h2')
    expect(h2.textContent).toBe('Order placed')
    const badge = container.querySelector('.badge-cod')
    expect(badge.textContent).toBe('Cash on delivery')
    expect(screen.getByText('Payment is due when your order is delivered.')).toBeInTheDocument()
  })

  it('renders line items with image fallback', () => {
    render(<OrderConfirmation order={ORDER} />)
    expect(screen.getByText('Widget')).toBeInTheDocument()
    expect(screen.getByText('Gadget')).toBeInTheDocument()
    expect(screen.getByText('×2')).toBeInTheDocument()
    expect(screen.getByText('×1')).toBeInTheDocument()
  })

  it('shows "No image" placeholder when imageUrl missing', () => {
    render(<OrderConfirmation order={ORDER} />)
    expect(screen.getByText('No image')).toBeInTheDocument()
  })

  it('renders totals including discount and shipping', () => {
    render(<OrderConfirmation order={ORDER} />)
    expect(screen.getByText('US $44.98')).toBeInTheDocument()
    expect(screen.getByText('-US $5.00')).toBeInTheDocument()
    expect(screen.getByText('Free')).toBeInTheDocument()
    const totalTexts = screen.getAllByText('US $39.98')
    expect(totalTexts.length).toBeGreaterThanOrEqual(1)
  })

  it('returns null when no order', () => {
    const { container } = render(<OrderConfirmation order={null} />)
    expect(container.innerHTML).toBe('')
  })
})
