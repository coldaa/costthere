import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { destinationsForCountry } from '../features/trip/itinerary'
import { FALLBACK_RATES } from '../features/rates/fallback-rates'
import { CountryPage } from './CountryPage'

vi.mock('../hooks/useRates', () => ({
  useRates: () => ({
    snapshot: FALLBACK_RATES,
    status: 'live',
    source: 'network',
  }),
}))

function renderCountry(country: 'colombia' | 'peru') {
  return render(
    <MemoryRouter>
      <CountryPage country={country} />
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
    expect(screen.getByRole('link', { name: 'Colombia', exact: true })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByLabelText('Colombian pesos (COP)')).toBeVisible()
    expect(screen.getByText('Colombia uses the Colombian peso (COP).')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Typical prices' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Select a city' })).toBeVisible()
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

    for (const stop of destinationsForCountry('colombia')) {
      expect(screen.getByRole('link', { name: stop.name })).toHaveAttribute('href', `/colombia/${stop.id}`)
    }
  })

  it('states Peru’s currency and links its places', () => {
    renderCountry('peru')

    expect(screen.getByText('Peru uses the Peruvian sol (PEN).')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Peru', exact: true })).toHaveAttribute('aria-current', 'page')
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
})
