import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { TierManager } from '../components/TierManager.jsx'

describe('TierManager', () => {
  it('adds a tier and reports the updated rows', () => {
    const onChange = vi.fn()
    render(<TierManager value={[]} onChange={onChange} />)

    fireEvent.change(screen.getByLabelText('New tier minimum quantity'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('New tier price'), { target: { value: '22' } })
    fireEvent.click(screen.getByText('Add Tier'))

    expect(onChange).toHaveBeenLastCalledWith([{ minQty: '3', price: '22' }])
  })

  it('removes a tier', () => {
    const onChange = vi.fn()
    render(<TierManager value={[{ minQty: '3', price: '22' }]} onChange={onChange} />)

    fireEvent.click(screen.getByTitle('Remove tier'))

    expect(onChange).toHaveBeenLastCalledWith([])
  })

  it('edits an existing tier row', () => {
    const onChange = vi.fn()
    render(<TierManager value={[{ minQty: '3', price: '22' }]} onChange={onChange} />)

    fireEvent.change(screen.getByLabelText('Tier price'), { target: { value: '21' } })

    expect(onChange).toHaveBeenLastCalledWith([{ minQty: '3', price: '21' }])
  })
})