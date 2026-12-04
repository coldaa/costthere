import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { country } from '../data/catalogue'
import { HOME_CURRENCY_KEY } from '../features/converter/home-currency'
import { FALLBACK_RATES } from '../features/rates/fallback-rates'
import { CountryPage } from './CountryPage'
import { TripPage } from './TripPage'

vi.mock('../hooks/useRates', () => ({
  useRates: () => ({ snapshot: FALLBACK_RATES, status: 'live', source: 'network' }),
}))

function renderCountry(slug: string) {
  const published = country(slug)
  if (!published) throw new Error(`${slug} is not published`)
  return render(
    <MemoryRouter>
      <CountryPage country={published} />
    </MemoryRouter>,
  )
}

function renderTrip(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/trip" element={<TripPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

const esimLinks = () => screen.queryAllByRole('link', { name: /^eSIM for/ })

describe('eSIM offer on the country page', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem(HOME_CURRENCY_KEY, 'GBP')
  })

  it('follows the food and drink prices with the Peru offer on the Peru country-page link', () => {
    renderCountry('peru')
    const [link] = esimLinks()
    expect(esimLinks()).toHaveLength(1)
    expect(link).toHaveAccessibleName(/eSIM for Peru/)
    expect(link).toHaveAttribute('href', 'https://airalo.tpo.lv/UduKJoEt')
    expect(link).toHaveAttribute('rel', 'sponsored noopener')
    expect(within(link).getByText('£3.37 to £21.70')).toBeVisible()
    expect(within(link).getByText('Partner link')).toBeVisible()

    const prices = screen.getByRole('heading', { name: 'Food and drink prices in Peru' })
    expect(prices.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('uses the Colombia country-page link on Colombia', () => {
    renderCountry('colombia')
    expect(esimLinks()[0]).toHaveAttribute('href', 'https://airalo.tpo.lv/SrgExfUm')
  })

  it('shows no offer on Japan', () => {
    renderCountry('japan')
    expect(esimLinks()).toHaveLength(0)
  })
})

describe('eSIM offer on the trip page', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem(HOME_CURRENCY_KEY, 'GBP')
  })

  it('shows one Peru offer on the trip link for two Peru stops', () => {
    renderTrip('/trip?stops=cusco~lima')
    const links = esimLinks()
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAccessibleName(/eSIM for Peru/)
    expect(links[0]).toHaveAttribute('href', 'https://airalo.tpo.lv/Hjo18Eu5')
    expect(within(links[0]).getByText('£3.37 to £21.70')).toBeVisible()
  })

  it('shows one offer per country, in stop order', () => {
    renderTrip('/trip?stops=bogota~cusco~cartagena')
    expect(esimLinks().map((link) => link.getAttribute('href'))).toEqual([
      'https://airalo.tpo.lv/EfuGhzBy',
      'https://airalo.tpo.lv/Hjo18Eu5',
    ])
  })

  it('shows no offer for a country without one', () => {
    renderTrip('/trip?stops=tokyo')
    expect(esimLinks()).toHaveLength(0)
  })
})
