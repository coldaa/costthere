import { readFileSync } from 'node:fs'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HOME_CURRENCY_KEY } from '../features/converter/home-currency'
import { FALLBACK_RATES } from '../features/rates/fallback-rates'
import { countries, placesForCountry } from '../data/catalogue'
import { DAILY_SPEND_STORAGE_KEY, writeDailySpend } from '../features/place/daily-spend'
import { TRIP_STORAGE_KEY } from '../features/trip/trip-storage'
import { TripPage } from './TripPage'

vi.mock('../hooks/useRates', () => ({
  useRates: () => ({
    snapshot: FALLBACK_RATES,
    status: 'live',
    source: 'network',
  }),
}))

function renderTrip(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/trip" element={<TripPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('TripPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('copies the current URL when Send this trip is tapped, even if share exists', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    const share = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: share,
    })

    renderTrip('/trip?stops=bogota')
    await user.click(screen.getByRole('button', { name: 'Send this trip' }))

    expect(writeText).toHaveBeenCalledWith(window.location.href)
    expect(share).toHaveBeenCalledWith({ url: window.location.href, title: 'Your trip' })
  })

  it('keeps Edit trip beside the Your trip heading, and titles the page Your trip', () => {
    renderTrip('/trip?stops=cusco~bogota')

    expect(document.title).toBe('Your trip')
    const heading = screen.getByRole('heading', { level: 1, name: 'Your trip' })
    const edit = screen.getByRole('button', { name: 'Edit trip' })
    expect(heading.nextElementSibling).toBe(edit)
    expect(screen.queryByRole('navigation', { name: 'Country' })).not.toBeInTheDocument()
  })

  it('lists every published place under its country on the empty trip page', () => {
    renderTrip('/trip')

    expect(screen.getByText('Read a guide')).toBeVisible()
    expect(screen.queryByText('Read a city guide')).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(
      countries().map((item) => item.name),
    )
    for (const item of countries()) {
      const list = screen.getByRole('list', { name: item.name })
      for (const place of placesForCountry(item.slug)) {
        expect(within(list).getByRole('link', { name: place.name })).toHaveAttribute('href', `/${item.slug}/${place.id}`)
      }
    }
  })

  it('says the kept trip shows on the pages for its places, without naming Colombia', () => {
    renderTrip('/trip?stops=cusco~bogota')

    expect(
      screen.getByText(
        'This trip is only in this link. Keep it on this phone to come back to it, and to see it on the pages for its places.',
      ),
    ).toBeVisible()
    // The eSIM offers name their countries; the rest of the page does not.
    const page = document.body.cloneNode(true) as HTMLElement
    page.querySelectorAll('.guide-offers').forEach((offers) => offers.remove())
    expect(page).not.toHaveTextContent(/Colombia(?! \(| peso)/)
  })

  it('shows the trip total after Send this trip and before the converter, only when the trip has stops', () => {
    localStorage.setItem(HOME_CURRENCY_KEY, 'GBP')
    writeDailySpend('cusco', [{ item: 'coffee', band: null, quantity: 1 }])
    renderTrip('/trip?stops=cusco.2026-12-03.2026-12-08~bogota')

    const section = screen.getByRole('region', { name: 'Trip total' })
    expect(within(section).getByText(/^£\d+ to £\d+$/)).toBeVisible()
    const send = screen.getByRole('button', { name: 'Send this trip' })
    const converter = screen.getByLabelText('Peruvian sol (PEN)')
    expect(send.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(section.compareDocumentPosition(converter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('has no trip total on the empty trip page', () => {
    renderTrip('/trip')

    expect(screen.queryByRole('region', { name: 'Trip total' })).not.toBeInTheDocument()
  })

  it('gives a guest opening the link no total, and keeps daily spend out of the link and the kept trip', () => {
    renderTrip('/trip?stops=cusco.2026-12-03.2026-12-08')

    const section = screen.getByRole('region', { name: 'Trip total' })
    expect(within(section).getByText("No total yet. Pick a day's spending on a stop's guide.")).toBeVisible()
    expect(section).not.toHaveTextContent('£')
    expect(localStorage.getItem(TRIP_STORAGE_KEY)).toBeNull()
    expect(localStorage.getItem(DAILY_SPEND_STORAGE_KEY)).toBeNull()
  })

  it('converts in the selected guide’s currency on a trip across countries', async () => {
    const user = userEvent.setup()
    localStorage.setItem(HOME_CURRENCY_KEY, 'GBP')
    renderTrip('/trip?stops=cusco~bogota')

    const stops = document.querySelectorAll('.trip-list li')
    expect([...stops].map((stop) => stop.textContent)).toEqual(['Cusco, dates not set', 'Bogotá, dates not set'])
    expect(screen.getByLabelText('Peruvian sol (PEN)')).toBeVisible()
    expect(screen.queryByLabelText('Colombian peso (COP)')).not.toBeInTheDocument()
    const cusco = screen.getByRole('region', { name: 'Cusco price guide' })
    expect(within(cusco).getAllByText(/^S\/ \d/).length).toBeGreaterThan(0)
    expect(cusco.querySelector('.range-home')?.textContent).toMatch(/£/)

    await user.click(screen.getByRole('button', { name: /Price guide/ }))
    await user.click(screen.getByRole('option', { name: 'Bogotá' }))

    expect(screen.getByLabelText('Colombian peso (COP)')).toBeVisible()
    expect(screen.queryByLabelText('Peruvian sol (PEN)')).not.toBeInTheDocument()
    const bogota = screen.getByRole('region', { name: 'Bogotá price guide' })
    expect(within(bogota).getAllByText(/^COP \d/).length).toBeGreaterThan(0)
    expect(bogota.querySelector('.range-home')?.textContent).toMatch(/£/)
  })

  it('on an Other day with no guide picked, shows the note and no converter, then converts once a guide is picked', async () => {
    const user = userEvent.setup()
    localStorage.setItem(HOME_CURRENCY_KEY, 'GBP')
    renderTrip('/trip?stops=o.Quito~cusco')

    expect(screen.getByText('No price guide for Quito.')).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Currency converter' })).not.toBeInTheDocument()
    expect(screen.queryByText('Cards, ATMs and street exchanges may have additional fees.')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Price guide Choose a guide' }))
    await user.click(screen.getByRole('option', { name: 'Cusco' }))

    expect(screen.getByLabelText('Peruvian sol (PEN)')).toBeVisible()
    expect(screen.getByText('Cards, ATMs and street exchanges may have additional fees.')).toBeVisible()
    expect(screen.getByText('No price guide for Quito.')).toBeVisible()
  })

  it('shows Cartagena headings and bands on the open stop, and not the answer', () => {
    localStorage.setItem(HOME_CURRENCY_KEY, 'GBP')
    renderTrip('/trip?stops=cartagena')

    const guide = screen.getByRole('region', { name: 'Cartagena price guide' })
    expect(within(guide).getByRole('heading', { name: 'Food and drink' })).toBeVisible()
    expect(within(guide).getByRole('heading', { name: 'Getting around' })).toBeVisible()
    expect(within(guide).getByText('Casual lunch')).toBeVisible()
    expect(within(guide).getByRole('heading', { name: 'Local beer' })).toBeVisible()
    expect(within(guide).getByRole('heading', { name: 'Typical dinner' })).toBeVisible()
    expect(within(guide).getByText('COP 3,000 to 6,000')).toBeVisible()
    expect(within(guide).getByText('A coffee in a neighbourhood spot, where residents buy it.')).toBeVisible()
    expect(within(guide).getAllByText('COP 15,000 to 25,000')).toHaveLength(2)
    expect(
      within(guide).getByText(
        "A main at a casual local restaurant, from Two Travel's range and Numbeo's inexpensive meal.",
      ),
    ).toBeVisible()
    expect(within(guide).getByText('COP 28,000 to 36,000')).toBeVisible()
    expect(within(guide).getByText('A set lunch inside the walls, or a sandwich or waffle at a brunch café.')).toBeVisible()
    expect(within(guide).getByText('COP 3,500 to 6,000')).toBeVisible()
    expect(within(guide).getByText('A bottle of Águila or Club Colombia from a neighbourhood tienda.')).toBeVisible()
    expect(within(guide).getByText('COP 3,495 to 5,100')).toBeVisible()
    expect(within(guide).getByText('A 1.5 litre bottle from a neighbourhood shop.')).toBeVisible()
    expect(within(guide).getByText('COP 6,000 to 9,421')).toBeVisible()
    expect(within(guide).getByText('A small restaurant bottle.')).toBeVisible()
    expect(within(guide).getByText('COP 40,000 to 65,000')).toBeVisible()
    expect(within(guide).getAllByText('Luxury')).toHaveLength(5)
    expect(within(guide).queryByRole('button', { name: /Add to daily spend/ })).not.toBeInTheDocument()
    expect(within(guide).getByText('COP 3,900 to 4,000')).toBeVisible()
    expect(
      within(guide).getByText('Official 2026 urban bus and buseta fare. A microbus is the low end of this span.'),
    ).toBeVisible()
    expect(within(guide).getAllByText('No luxury band for this item in Cartagena').length).toBeGreaterThan(0)
    expect(within(guide).getByText('Typical ranges, not a live menu.')).toBeVisible()
    expect(within(guide).getAllByText('£3.56 to £5.93')).toHaveLength(2)
    expect(guide).not.toHaveTextContent('Snapshot reviewed')
    expect(guide.textContent?.indexOf('Food and drink')).toBeLessThan(guide.textContent?.indexOf('Getting around') ?? -1)
    expect(guide.textContent?.indexOf('Budget')).toBeLessThan(guide.textContent?.indexOf('Mid-range') ?? -1)
    expect(guide).not.toHaveTextContent('Cartagena is the dearest city in Colombia for a tourist.')
    expect(screen.queryByRole('region', { name: 'Comparison' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Brief' })).not.toBeInTheDocument()

    const shell = readFileSync('src/index.css', 'utf8').match(/\.app-shell \{[^}]+\}/)?.[0] ?? ''
    expect(shell).toContain('width: min(28rem, 100%)')
    expect(shell).not.toContain('40rem')
  })

  it('shows Palomino headings and bands on the open stop, and not the answer', () => {
    renderTrip('/trip?stops=palomino')

    const guide = screen.getByRole('region', { name: 'Palomino price guide' })
    expect(within(guide).getByRole('heading', { name: 'Food and drink' })).toBeVisible()
    expect(within(guide).getByRole('heading', { name: 'Getting around' })).toBeVisible()
    expect(within(guide).getByRole('heading', { name: 'Local beer' })).toBeVisible()
    expect(within(guide).getByRole('heading', { name: 'Typical dinner' })).toBeVisible()
    expect(within(guide).getByText('COP 6,000')).toBeVisible()
    expect(within(guide).getByText('A beer from a vendor on the beach. The source does not name the brand.')).toBeVisible()
    expect(within(guide).getByText('COP 14,000 to 30,000')).toBeVisible()
    expect(within(guide).getAllByText('COP 1,000 to 2,000')).toHaveLength(2)
    expect(
      within(guide).getByText(
        'A litre of a basic bottled water, the Colombia price. The same page tells coastal visitors to stick to bottled water.',
      ),
    ).toBeVisible()
    expect(within(guide).getByText('COP 20,000')).toBeVisible()
    expect(within(guide).getByText('COP 25,000 to 60,000')).toBeVisible()
    expect(within(guide).getAllByText('Mid-range')).toHaveLength(2)
    expect(within(guide).getAllByText('Luxury')).toHaveLength(2)
    expect(within(guide).getAllByText('No luxury band for this item in Palomino').length).toBeGreaterThan(0)
    expect(within(guide).getByText('Typical ranges, not a live menu.')).toBeVisible()
    expect(within(guide).getByText('COP 10,000 to 18,000')).toBeVisible()
    expect(within(guide).getByText('A shared taxi or minibus toward Santa Marta, per person.')).toBeVisible()
    expect(guide.textContent?.indexOf('Food and drink')).toBeLessThan(guide.textContent?.indexOf('Getting around') ?? -1)
    expect(guide.textContent?.indexOf('Budget')).toBeLessThan(guide.textContent?.indexOf('Mid-range') ?? -1)
    expect(guide).not.toHaveTextContent(
      'A set lunch in Palomino is COP 12,000 to 30,000 at a fonda or local restaurant.',
    )

    const shell = readFileSync('src/index.css', 'utf8').match(/\.app-shell \{[^}]+\}/)?.[0] ?? ''
    expect(shell).toContain('width: min(28rem, 100%)')
    expect(shell).not.toContain('40rem')
  })
})
