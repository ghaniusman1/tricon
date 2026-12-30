import { render, screen, fireEvent } from '@testing-library/react'
import CouponCard from '../components/CouponCard.jsx'

const APPLIED = { code: 'SAVE10', label: '10% off', min: 0 }

describe('CouponCard display', () => {
  it('shows apply form when no coupon applied', () => {
    render(<CouponCard subtotal={100} applied={null} onApply={() => {}} onRemove={() => {}} />)
    expect(screen.getByPlaceholderText('Enter code')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Apply' })).toBeInTheDocument()
  })

  it('shows applied coupon chip when applied', () => {
    render(<CouponCard subtotal={100} applied={APPLIED} onApply={() => {}} onRemove={() => {}} />)
    expect(screen.getByText('SAVE10')).toBeInTheDocument()
    expect(screen.getByText('10% off')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument()
  })

  it('disables Apply button when code is empty', () => {
    render(<CouponCard subtotal={100} applied={null} onApply={() => {}} onRemove={() => {}} />)
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()
  })

  it('shows error when apply fails', () => {
    render(
      <CouponCard
        subtotal={100}
        applied={null}
        onApply={() => { throw new Error('Code not found') }}
        onRemove={() => {}}
      />
    )
    fireEvent.change(screen.getByPlaceholderText('Enter code'), { target: { value: 'BADCODE' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect(screen.getByText('Code not found')).toBeInTheDocument()
  })

  it('clears error when typing in coupon input', () => {
    render(
      <CouponCard
        subtotal={100}
        applied={null}
        onApply={() => { throw new Error('Code not found') }}
        onRemove={() => {}}
      />
    )
    const input = screen.getByPlaceholderText('Enter code')
    fireEvent.change(input, { target: { value: 'SAVE10' } })
    expect(screen.queryByText('Code not found')).not.toBeInTheDocument()
  })
})
