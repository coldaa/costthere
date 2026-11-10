import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { writeDailySpend } from '../features/place/daily-spend'
import type { RateSnapshot } from '../features/rates/fallback-rates'
import { decodeTripSearch } from '../features/trip/trip'
import { TripTotal } from './TripTotal'

const RATES: RateSnapshot = {
  date: '2026-11-10',
  fetchedAt: '2026-11-10T12:00:00.000Z',
  cop: 4000,
  pen: 4,
  gbp: 0.8,
  eur: 0.9,
  cad: 1.4,
  aud: 1.5,
  jpy: 150,
  vnd: 25000,
}

function tripFrom(stops: string) {
  const decoded = decodeTripSearch(`?stops=${stops}`)
  if (!decoded.ok) throw new Error(decoded.message)
  return decoded.trip
}

const TRIP = tripFrom('cusco.2026-12-03.2026-12-08~o.Quito.2026-12-08.2026-12-11~bogota.2026-12-11.2026-12-14~lima')

describe('TripTotal', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('shows the home figure as a reference, with a breakdown by country and what is not counted', () => {
    writeDailySpend('cusco', [{ item: 'coffee', band: null, quantity: 1 }])

    render(<TripTotal trip={TRIP} rates={RATES} home="GBP" />)

    const section = screen.getByRole('region', { name: 'Trip total' })
    expect(within(section).getByText('£8 to £15')).toBeVisible()
    expect(within(section).getByText("At today's reference rate. Cards and cash will cost more.")).toBeVisible()

    const breakdown = section.querySelector('details')
    expect(breakdown).not.toBeNull()
    expect(within(breakdown as HTMLElement).getByText('Breakdown').tagName).toBe('SUMMARY')
    expect(within(section).getByText('Peru')).toBeInTheDocument()
    expect(within(section).getByText('S/ 40 to 75, £8 to £15')).toBeInTheDocument()
    expect(within(section).getByText('Cusco: S/ 8.00 to 15.00 a day, 5 nights')).toBeInTheDocument()
    expect(within(section).getByText('Not counted')).toBeInTheDocument()
    expect(within(section).getByText('Quito: no price guide')).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: 'Bogotá: no daily spend yet' })).toHaveAttribute(
      'href',
      '/colombia/bogota',
    )
    expect(within(section).getByRole('link', { name: 'Lima: no nights set' })).toHaveAttribute('href', '/peru/lima')
    expect(section).not.toHaveTextContent(/budget|estimate|verified/i)
  })

  it('says there is no total yet when nothing is counted', () => {
    render(<TripTotal trip={TRIP} rates={RATES} home="GBP" />)

    const section = screen.getByRole('region', { name: 'Trip total' })
    expect(within(section).getByText("No total yet. Pick a day's spending on a stop's guide.")).toBeVisible()
    expect(section).not.toHaveTextContent('£')
    expect(within(section).getByText('Quito: no price guide')).toBeInTheDocument()
  })

  it('shows only local subtotals without a rate snapshot', () => {
    writeDailySpend('cusco', [{ item: 'coffee', band: null, quantity: 1 }])

    render(<TripTotal trip={TRIP} rates={null} home="GBP" />)

    const section = screen.getByRole('region', { name: 'Trip total' })
    expect(section).not.toHaveTextContent('£')
    expect(within(section).getByText('Peru: S/ 40 to 75')).toBeVisible()
    expect(within(section).queryByText(/reference rate/)).not.toBeInTheDocument()
  })
})
