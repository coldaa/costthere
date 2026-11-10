import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { decodeTripSearch, tripPath } from '../features/trip/trip'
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

function renderCountry(slug: 'colombia' | 'japan' | 'peru') {
  const published = country(slug)
  if (!published) throw new Error(`${slug} is not published`)
  return render(
    <MemoryRouter>
      <CountryPage country={published} />
    </MemoryRouter>,
  )
}

function keep(search: string) {
  const decoded = decodeTripSearch(search)
  if (!decoded.ok) throw new Error(decoded.message)
  writeStoredTrip(decoded.trip)
  return decoded.trip
}

describe('CountryPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('is a country hub, not a default city guide', () => {
    renderCountry('colombia')

    expect(screen.getByRole('heading', { name: 'Prices in Colombia' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'CostThere' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('button', { name: 'Menu' })).toBeVisible()
    expect(screen.queryByRole('navigation', { name: 'Country' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Colombian peso (COP)')).toBeVisible()
    expect(
      screen.getByText(
        'Colombia uses the Colombian peso (COP). Each city has a price guide of typical local prices so you can judge a quote, and a converter to see specific prices in your home currency.',
      ),
    ).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Currency converter' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Average prices' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Typical prices' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Select a city' })).toBeVisible()
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Currency converter', 'Select a city', 'Average prices'])
    expect(screen.getByText('COP 10,579')).toBeVisible()
    expect(screen.queryByText(/to 14,000/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Price guide/ })).not.toBeInTheDocument()
    expect(screen.queryByText('TransMilenio / SITP')).not.toBeInTheDocument()
    expect(screen.queryByText('Metro')).not.toBeInTheDocument()
  })

  it('opens the same trip and country links as the home menu', async () => {
    const user = userEvent.setup()
    renderCountry('colombia')

    expect(screen.queryByRole('link', { name: 'My Trips' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Menu' }))
    expect(screen.getByRole('link', { name: 'My Trips' })).toHaveAttribute('href', '/trip')
    expect(screen.getByRole('link', { name: 'Colombia prices' })).toHaveAttribute('href', '/colombia')
    expect(screen.getByRole('link', { name: 'Peru prices' })).toHaveAttribute('href', '/peru')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('link', { name: 'My Trips' })).not.toBeInTheDocument()
  })

  it('links every catalogue city so the hub can be crawled', () => {
    renderCountry('colombia')

    for (const stop of placesForCountry('colombia')) {
      expect(screen.getByRole('link', { name: stop.name })).toHaveAttribute('href', `/colombia/${stop.id}`)
    }
  })

  it('states Peru’s currency and links its places', () => {
    renderCountry('peru')

    expect(screen.getByRole('heading', { name: 'Prices in Peru' })).toBeVisible()
    expect(
      screen.getByText(
        'Peru uses the Peruvian sol (PEN). Each city has a price guide of typical local prices so you can judge a quote, and a converter to see specific prices in your home currency.',
      ),
    ).toBeVisible()
    expect(screen.queryByRole('navigation', { name: 'Country' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Lima' })).toHaveAttribute('href', '/peru/lima')
    expect(screen.getByRole('link', { name: 'Salkantay Trek' })).toHaveAttribute('href', '/peru/salkantay')
    expect(screen.queryByText('Metropolitano')).not.toBeInTheDocument()
  })

  it.each(['colombia', 'japan', 'peru'] as const)('offers to plan a trip on the %s hub until this phone keeps one', (slug) => {
    renderCountry(slug)
    expect(screen.getByText(/Price guides and budgeting for every stop/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Plan a trip' })).toBeVisible()
  })

  it('shows no trip callout on the Japan hub for a Colombia-only kept trip', () => {
    keep('?stops=bogota~cartagena')

    renderCountry('japan')

    expect(screen.queryByRole('link', { name: 'View your trip' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Plan a trip' })).not.toBeInTheDocument()
    expect(document.querySelector('.trip-callout')).toBeNull()
  })

  it('shows the kept trip on the Japan hub when it includes Kyoto', () => {
    const trip = keep('?stops=bogota~kyoto')

    renderCountry('japan')

    expect(screen.getByRole('link', { name: 'View your trip' })).toHaveAttribute('href', tripPath(trip))
    expect(screen.getByText('Bogotá, Kyoto')).toBeVisible()
  })

  it('points the Colombia hub to today’s stop in Japan', () => {
    keep('?stops=kyoto~bogota')

    renderCountry('colombia')

    expect(screen.getByRole('link', { name: 'Prices for today in Kyoto' })).toHaveAttribute('href', '/japan/kyoto')
  })

  it('takes a saved trip back to /trip from View your trip', () => {
    const decoded = decodeTripSearch('?stops=bogota.2026-11-01.2026-11-04~o.Villa de Leyva')
    if (!decoded.ok) throw new Error(decoded.message)
    writeStoredTrip(decoded.trip)

    renderCountry('colombia')

    const card = screen.getByRole('link', { name: 'View your trip' })
    expect(card).toHaveAttribute('href', tripPath(decoded.trip))
    expect(screen.getByText('1 Nov 2026 to 4 Nov 2026')).toBeVisible()
    expect(screen.getByText('Bogotá, Villa de Leyva')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Plan a trip' })).not.toBeInTheDocument()
  })
})
