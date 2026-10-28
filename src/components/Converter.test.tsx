import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { HOME_CURRENCY_KEY } from '../features/converter/home-currency'
import type { RateSnapshot } from '../features/rates/fallback-rates'
import { country } from '../data/catalogue'
import { Converter } from './Converter'

const colombia = country('colombia')
if (!colombia) throw new Error('Colombia is not published')

const RATES: RateSnapshot = {
  date: '2026-10-27',
  fetchedAt: '2026-10-27T12:00:00.000Z',
  cop: 3154.42,
  pen: 3.4453,
  gbp: 0.74813,
  eur: 0.89247,
  cad: 1.401,
  aud: 1.4241,
  jpy: 157.57,
  vnd: 25806,
}

beforeEach(() => {
  localStorage.clear()
  Object.defineProperty(navigator, 'language', { value: 'en-US', configurable: true })
})

describe('Converter', () => {
  it('uses pounds when the browser language is British English', () => {
    Object.defineProperty(navigator, 'language', { value: 'en-GB', configurable: true })
    render(<Converter rates={RATES} country={colombia} />)
    expect(screen.getByLabelText('Pound sterling (GBP)')).toHaveValue('10')
    expect(screen.getByLabelText('Colombian peso (COP)')).toHaveValue('42,164')
  })

  it('converts ten dollars into whole pesos', () => {
    render(<Converter rates={RATES} country={colombia} />)
    expect(screen.getByLabelText('Colombian peso (COP)')).toHaveValue('31,544')
    expect(screen.getByLabelText('US dollars (USD)')).toHaveValue('10')
  })

  it('converts pesos back into the home currency', () => {
    render(<Converter rates={RATES} country={colombia} />)
    fireEvent.change(screen.getByLabelText('Colombian peso (COP)'), { target: { value: '31544' } })
    expect(screen.getByLabelText('US dollars (USD)')).toHaveValue('10.00')
  })

  it('keeps the peso amount when the home currency changes', () => {
    render(<Converter rates={RATES} country={colombia} />)
    fireEvent.change(screen.getByLabelText('Home currency'), { target: { value: 'GBP' } })
    expect(screen.getByLabelText('Colombian peso (COP)')).toHaveValue('31,544')
    expect(screen.getByLabelText('Pound sterling (GBP)')).toHaveValue('7.48')
  })

  it('starts from a saved home currency and remembers a new one', () => {
    localStorage.setItem(HOME_CURRENCY_KEY, 'GBP')
    const { unmount } = render(<Converter rates={RATES} country={colombia} />)
    expect(screen.getByLabelText('Colombian peso (COP)')).toHaveValue('42,164')
    fireEvent.change(screen.getByLabelText('Home currency'), { target: { value: 'EUR' } })
    unmount()

    render(<Converter rates={RATES} country={colombia} />)
    expect(screen.getByLabelText('Home currency')).toHaveValue('EUR')
  })

  it('does not render a separate middle conversion', () => {
    render(<Converter rates={RATES} country={colombia} />)
    expect(screen.queryByText(/at the mid-market rate/)).not.toBeInTheDocument()
  })
})
