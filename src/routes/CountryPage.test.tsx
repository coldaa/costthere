import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { decodeTripSearch, tripPath } from '../features/trip/colombia-trip'
import { country, placesForCountry } from '../data/catalogue'
import { FALLBACK_RATES } from '../features/rates/fallback-rates'
import { writeStoredTrip } from '../features/trip/trip-storage'
import { CountryPage } from './CountryPage'

vi.mock('../hooks/useRates', () => ({
  useRates: () => ({
    snapshot: FALLBACK_RATES,
    status: 'live',
    source: 'network',
  }),
}))

function renderCountry(slug: 'colombia' | 'peru') {
  const published = country(slug)
  if (!published) throw new Error(`${slug} is not published`)
  return render(
    <MemoryRouter>
      <CountryPage country={published} />
    </MemoryRouter>,
  )
}

describe('CountryPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('is a country hub, not a default city guide', () => {
    renderCountry('colombia')

    expect(screen.getByRole('heading', { name: 'CostThere' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'CostThere' })).toHaveAttribute('href', '/')
    expect(screen.queryByRole('navigation', { name: 'Country' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Colombian peso (COP)')).toBeVisible()
    expect(screen.getByText('Colombia uses the Colombian peso (COP).')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Average prices' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Typical prices' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Select a city' })).toBeVisible()
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Select a city', 'Average prices'])
    expect(screen.getByText('COP 8,600')).toBeVisible()
    expect(screen.queryByText(/to 14,000/)).not.toBeInTheDocument()
    expect(
      screen.getByText(
        'A price guide lists typical local prices so you can judge a quote before you convert it.',
      ),
    ).toBeVisible()
    expect(screen.queryByRole('button', { name: /^Price guide/ })).not.toBeInTheDocument()
    expect(screen.queryByText('TransMilenio / SITP')).not.toBeInTheDocument()
    expect(screen.queryByText('Metro')).not.toBeInTheDocument()
  })

  it('links every catalogue city so the hub can be crawled', () => {
    renderCountry('colombia')

    for (const stop of placesForCountry('colombia')) {
      expect(screen.getByRole('link', { name: stop.name })).toHaveAttribute('href', `/colombia/${stop.id}`)
    }
  })

  it('states Peru’s currency and links its places', () => {
    renderCountry('peru')

    expect(screen.getByText('Peru uses the Peruvian sol (PEN).')).toBeVisible()
    expect(screen.queryByRole('navigation', { name: 'Country' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Lima' })).toHaveAttribute('href', '/peru/lima')
    expect(screen.getByRole('link', { name: 'Salkantay Trek' })).toHaveAttribute('href', '/peru/salkantay')
    expect(screen.queryByText('Metropolitano')).not.toBeInTheDocument()
    expect(screen.queryByText(/Price guides and budgeting for every stop/)).not.toBeInTheDocument()
  })

  it('shows what a trip is for until this phone keeps one', () => {
    renderCountry('colombia')
    expect(screen.getByText(/Price guides and budgeting for every stop/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Plan a trip' })).toBeVisible()
  })

  it('takes a saved trip back to /trip from View your trip', () => {
    const decoded = decodeTripSearch('?stops=bogota.2026-11-01.2026-11-04~o.Santa Marta')
    if (!decoded.ok) throw new Error(decoded.message)
    writeStoredTrip(decoded.trip)

    renderCountry('colombia')

    const card = screen.getByRole('link', { name: 'View your trip' })
    expect(card).toHaveAttribute('href', tripPath(decoded.trip))
    expect(screen.getByText('1 Nov 2026 to 4 Nov 2026')).toBeVisible()
    expect(screen.getByText('Bogotá, Santa Marta')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Plan a trip' })).not.toBeInTheDocument()
  })
})
