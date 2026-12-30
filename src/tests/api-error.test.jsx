import { vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ErrorBox } from '../components/Status.jsx'

describe('API error handling', () => {
  it('renders error message and retry button', () => {
    const onRetry = vi.fn()
    render(<ErrorBox error={new Error('Network failed')} onRetry={onRetry} />)
    expect(screen.getByText(/Something went wrong/)).toBeInTheDocument()
    expect(screen.getByText(/Network failed/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('falls back to default message when error has no message', () => {
    render(<ErrorBox error={null} />)
    expect(screen.getByText(/Please try again/)).toBeInTheDocument()
  })

  it('calls onRetry when button clicked', () => {
    const onRetry = vi.fn()
    render(<ErrorBox error={new Error('Failed')} onRetry={onRetry} />)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
