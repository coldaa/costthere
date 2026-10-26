import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Converter } from './Converter'

describe('Converter', () => {
  it('converts pounds into whole pesos in the pesos field', () => {
    render(<Converter rate={4172.8} currency="COP" />)
    fireEvent.change(screen.getByLabelText('Pound sterling (GBP)'), { target: { value: '10' } })
    expect(screen.getByLabelText('Colombian pesos (COP)')).toHaveValue('41,728')
  })

  it('converts pesos back into pounds in the pounds field', () => {
    render(<Converter rate={4172.8} currency="COP" />)
    fireEvent.change(screen.getByLabelText('Colombian pesos (COP)'), { target: { value: '41728' } })
    expect(screen.getByLabelText('Pound sterling (GBP)')).toHaveValue('10.00')
  })

  it('does not render a separate middle conversion', () => {
    render(<Converter rate={4172.8} currency="COP" />)
    expect(screen.queryByText(/at the mid-market rate/)).not.toBeInTheDocument()
  })
})
