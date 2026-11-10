import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { countries, placesForCountry } from '../data/catalogue'
import { addDays, formatDay, formatDayName } from '../features/trip/trip'
import { TRIP_STORAGE_KEY } from '../features/trip/trip-storage'
import { todayOnThisPhone } from '../features/trip/today'
import { PlanTripPage } from './PlanTripPage'

function Landed() {
  const location = useLocation()
  return <p data-testid="landed">{`${location.pathname}${location.search}`}</p>
}

async function pickRange(user: ReturnType<typeof userEvent.setup>, start: string, end: string) {
  if (start.slice(0, 7) !== todayOnThisPhone().slice(0, 7)) {
    await user.click(screen.getByRole('button', { name: 'Next month' }))
  }
  await user.click(screen.getByRole('button', { name: formatDayName(start) }))
  if (end.slice(0, 7) !== start.slice(0, 7)) {
    await user.click(screen.getByRole('button', { name: 'Next month' }))
  }
  await user.click(screen.getByRole('button', { name: formatDayName(end) }))
}

// 16 Nov 2026 reads as 16 Nov on a stop; the year is on the trip span.
function shortDay(iso: string) {
  return formatDay(iso).replace(/ \d{4}$/, '')
}

// Stands in for the phone's back gesture.
function BrowserBack() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate(-1)}>
      Browser back
    </button>
  )
}

function renderPlan(path = '/trip/new') {
  return render(
    <MemoryRouter initialEntries={['/japan', path]} initialIndex={1}>
      <BrowserBack />
      <Routes>
        <Route path="/trip/new" element={<PlanTripPage />} />
        <Route path="*" element={<Landed />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('PlanTripPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('opens on why a trip is worth making, with no step count yet', () => {
    renderPlan()

    expect(document.title).toBe('Plan a trip')
    expect(screen.getByRole('heading', { level: 1, name: "Every stop's prices, in one link." })).toBeVisible()
    expect(screen.getByText('A price guide for every stop')).toBeVisible()
    expect(screen.getByText("Opens on today's stop")).toBeVisible()
    expect(screen.getByText('A trip total')).toBeVisible()
    expect(screen.getByText('Send it, no sign-up')).toBeVisible()
    expect(screen.queryByText(/Step \d of 3/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Choose your places' })).toBeVisible()
  })

  it('finds a place in any country by typing it without accents, and adds it as a stop with its price guide', async () => {
    const user = userEvent.setup()
    renderPlan()
    await user.click(screen.getByRole('button', { name: 'Choose your places' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Where are you going?' })).toHaveFocus()
    expect(screen.getByText('Step 1 of 3')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Next: dates' })).toBeDisabled()

    await user.type(screen.getByRole('searchbox', { name: 'Add a place' }), 'bogota')
    await user.click(screen.getByRole('option', { name: 'Bogotá, Colombia' }))

    const stops = within(screen.getByRole('list', { name: "Stops, in the order you'll visit" })).getAllByRole('listitem')
    expect(stops).toHaveLength(1)
    expect(within(stops[0]).getByText('Bogotá')).toBeVisible()
    expect(within(stops[0]).getByText('Colombia')).toBeVisible()
    expect(within(stops[0]).getByText('Price guide')).toBeVisible()
    expect(screen.getByRole('searchbox', { name: 'Add a place' })).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Next: dates' })).toBeEnabled()
  })

  it('adds a place we do not publish by name, and offers a published place instead of an Other', async () => {
    const user = userEvent.setup()
    renderPlan()
    await user.click(screen.getByRole('button', { name: 'Choose your places' }))
    const search = screen.getByRole('searchbox', { name: 'Add a place' })

    await user.type(search, 'cusco')
    expect(screen.getByRole('option', { name: 'Cusco, Peru' })).toBeVisible()
    expect(screen.queryByRole('option', { name: /by name/ })).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'Quito')
    await user.click(screen.getByRole('option', { name: 'Add Quito by name' }))

    const stop = within(screen.getByRole('list', { name: "Stops, in the order you'll visit" })).getByRole('listitem')
    expect(within(stop).getByText('Quito')).toBeVisible()
    expect(within(stop).getByText('No price guide')).toBeVisible()
  })

  it('moves and removes a stop from its handle, without dragging', async () => {
    const user = userEvent.setup()
    renderPlan('/trip/new?start=lima')
    await user.click(screen.getByRole('button', { name: 'Choose your places' }))
    await user.type(screen.getByRole('searchbox', { name: 'Add a place' }), 'cusco')
    await user.click(screen.getByRole('option', { name: 'Cusco, Peru' }))
    await user.type(screen.getByRole('searchbox', { name: 'Add a place' }), 'kyoto')
    await user.click(screen.getByRole('option', { name: 'Kyoto, Japan' }))
    const names = () =>
      within(screen.getByRole('list', { name: "Stops, in the order you'll visit" }))
        .getAllByRole('listitem')
        .map((row) => row.querySelector('.plan-stop-name')?.textContent)
    expect(names()).toEqual(['Lima', 'Cusco', 'Kyoto'])

    await user.click(screen.getByRole('button', { name: 'Move or remove Kyoto' }))
    await user.click(screen.getByRole('button', { name: 'Move Kyoto up' }))
    expect(names()).toEqual(['Lima', 'Kyoto', 'Cusco'])

    await user.click(screen.getByRole('button', { name: 'Move or remove Lima' }))
    await user.click(screen.getByRole('button', { name: 'Remove Lima' }))
    expect(names()).toEqual(['Kyoto', 'Cusco'])
  })

  it('suggests three more places from the last stop’s country, and adds one with a tap', async () => {
    const user = userEvent.setup()
    renderPlan('/trip/new?start=lima')
    await user.click(screen.getByRole('button', { name: 'Choose your places' }))

    const suggestions = within(screen.getByRole('group', { name: 'Suggested places' })).getAllByRole('button')
    expect(suggestions.map((button) => button.textContent)).toEqual(['+ Arequipa', '+ Colca Canyon', '+ Cusco'])

    await user.click(screen.getByRole('button', { name: '+ Cusco' }))
    expect(
      within(screen.getByRole('list', { name: "Stops, in the order you'll visit" })).getAllByRole('listitem'),
    ).toHaveLength(2)
    expect(screen.queryByRole('button', { name: '+ Cusco' })).not.toBeInTheDocument()
  })

  it('stops adding places at 20 stops and says why', async () => {
    const user = userEvent.setup()
    renderPlan()
    await user.click(screen.getByRole('button', { name: 'Choose your places' }))
    const names = countries().flatMap((item) => placesForCountry(item.slug).map((place) => [place.name, item.name]))
    for (const [name, countryName] of names.slice(0, 20)) {
      await user.type(screen.getByRole('searchbox', { name: 'Add a place' }), name)
      await user.click(screen.getByRole('option', { name: `${name}, ${countryName}` }))
    }

    expect(screen.queryByRole('searchbox', { name: 'Add a place' })).not.toBeInTheDocument()
    expect(screen.getByText('A trip can have up to 20 stops.')).toBeVisible()
  })

  it('asks for the trip dates on a calendar with past days unavailable, then for nights', async () => {
    const user = userEvent.setup()
    const today = todayOnThisPhone()
    renderPlan('/trip/new?start=lima')
    await user.click(screen.getByRole('button', { name: 'Choose your places' }))
    await user.click(screen.getByRole('button', { name: 'Next: dates' }))

    expect(screen.getByRole('heading', { level: 1, name: 'When are you going?' })).toHaveFocus()
    expect(screen.getByText('Step 2 of 3')).toBeVisible()
    if (today.slice(8) !== '01') {
      expect(screen.getByRole('button', { name: formatDayName(addDays(today, -1)) })).toBeDisabled()
    }
    const start = addDays(today, 1)
    const end = addDays(today, 4)
    await pickRange(user, start, end)
    expect(screen.getByText('3 nights')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Next: nights' }))
    expect(screen.getByRole('heading', { level: 1, name: 'How many nights in each?' })).toHaveFocus()
    expect(screen.getByText('Step 3 of 3')).toBeVisible()
  })

  it('gives every night to the first stop, then moves nights between stops with dates sharing the travel day', async () => {
    const user = userEvent.setup()
    const today = todayOnThisPhone()
    renderPlan('/trip/new?start=lima')
    await user.click(screen.getByRole('button', { name: 'Choose your places' }))
    await user.click(screen.getByRole('button', { name: '+ Cusco' }))
    await user.click(screen.getByRole('button', { name: 'Next: dates' }))
    await pickRange(user, addDays(today, 1), addDays(today, 4))
    await user.click(screen.getByRole('button', { name: 'Next: nights' }))

    const rows = () => within(screen.getByRole('list', { name: 'Nights in each stop' })).getAllByRole('listitem')
    expect(screen.getByText('3 of 3 nights placed')).toBeVisible()
    expect(within(rows()[0]).getByText('3 nights')).toBeVisible()
    expect(within(rows()[1]).getByText('Peru · No nights yet')).toBeVisible()
    expect(screen.getByRole('button', { name: 'More nights in Cusco' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Fewer nights in Lima' }))
    expect(screen.getByText('2 of 3 nights placed')).toBeVisible()
    expect(screen.getByText('1 left')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'More nights in Cusco' }))
    expect(within(rows()[0]).getByText(`Peru · ${shortDay(addDays(today, 1))} to ${shortDay(addDays(today, 3))}`)).toBeVisible()
    expect(within(rows()[1]).getByText(`Peru · ${shortDay(addDays(today, 3))} to ${shortDay(addDays(today, 4))}`)).toBeVisible()
  })

  it('keeps the trip on this phone when it is made, and offers to open it, send it, and start the trip total', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
    const today = todayOnThisPhone()
    renderPlan('/trip/new?start=lima')
    await user.click(screen.getByRole('button', { name: 'Choose your places' }))
    await user.type(screen.getByRole('searchbox', { name: 'Add a place' }), 'Quito')
    await user.click(screen.getByRole('option', { name: 'Add Quito by name' }))
    await user.click(screen.getByRole('button', { name: 'Next: dates' }))
    await pickRange(user, addDays(today, 1), addDays(today, 4))
    await user.click(screen.getByRole('button', { name: 'Next: nights' }))
    await user.click(screen.getByRole('button', { name: 'Fewer nights in Lima' }))
    await user.click(screen.getByRole('button', { name: 'More nights in Quito' }))
    await user.click(screen.getByRole('button', { name: 'Make my trip' }))

    const link = `lima.${addDays(today, 1)}.${addDays(today, 3)}~o.Quito.${addDays(today, 3)}.${addDays(today, 4)}`
    expect(screen.getByRole('heading', { level: 1, name: 'Your trip is ready.' })).toHaveFocus()
    expect(screen.getByText('Kept on this phone')).toBeVisible()
    expect(JSON.parse(localStorage.getItem(TRIP_STORAGE_KEY) ?? 'null')).toEqual({
      v: 1,
      stops: [
        { kind: 'catalogue', slug: 'lima', start: addDays(today, 1), end: addDays(today, 3) },
        { kind: 'other', name: 'Quito', start: addDays(today, 3), end: addDays(today, 4) },
      ],
    })
    expect(screen.getByRole('link', { name: 'Next: start your trip total' })).toHaveAttribute('href', '/peru/lima')

    await user.click(screen.getByRole('button', { name: 'Send to the people going' }))
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/trip?${new URLSearchParams({ stops: link })}`)

    await user.click(screen.getByRole('link', { name: 'Open your trip' }))
    expect(screen.getByTestId('landed')).toHaveTextContent(`/trip?${new URLSearchParams({ stops: link })}`)
  })

  it('does not step back into the questions once the trip is made', async () => {
    const user = userEvent.setup()
    renderPlan('/trip/new?start=kyoto')
    await user.click(screen.getByRole('button', { name: 'Choose your places' }))
    await user.click(screen.getByRole('button', { name: 'Next: dates' }))
    await user.click(screen.getByRole('button', { name: 'No dates yet' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Your trip is ready.' })).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Browser back' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Your trip is ready.' })).toBeVisible()
    expect(screen.queryByRole('button', { name: /^Next/ })).not.toBeInTheDocument()
  })

  it('makes an undated trip when there are no dates yet, skipping nights', async () => {
    const user = userEvent.setup()
    renderPlan('/trip/new?start=kyoto')
    await user.click(screen.getByRole('button', { name: 'Choose your places' }))
    await user.click(screen.getByRole('button', { name: 'Next: dates' }))
    await user.click(screen.getByRole('button', { name: 'No dates yet' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Your trip is ready.' })).toBeVisible()
    expect(JSON.parse(localStorage.getItem(TRIP_STORAGE_KEY) ?? 'null')).toEqual({
      v: 1,
      stops: [{ kind: 'catalogue', slug: 'kyoto', start: '', end: '' }],
    })
    expect(screen.queryByRole('link', { name: 'Next: start your trip total' })).not.toBeInTheDocument()
  })

  it('steps back with answers kept, and closing saves nothing', async () => {
    const user = userEvent.setup()
    renderPlan('/trip/new?start=lima')
    await user.click(screen.getByRole('button', { name: 'Choose your places' }))
    await user.click(screen.getByRole('button', { name: 'Next: dates' }))
    await user.click(screen.getByRole('button', { name: 'Back' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Where are you going?' })).toBeVisible()
    expect(
      within(screen.getByRole('list', { name: "Stops, in the order you'll visit" })).getByText('Lima'),
    ).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.getByTestId('landed')).toHaveTextContent('/japan')
    expect(localStorage.getItem(TRIP_STORAGE_KEY)).toBeNull()
  })

  it('says up front that finishing replaces the trip already kept on this phone', () => {
    localStorage.setItem(
      TRIP_STORAGE_KEY,
      JSON.stringify({ v: 1, stops: [{ kind: 'catalogue', slug: 'bogota', start: '', end: '' }] }),
    )
    renderPlan()

    expect(screen.getByText('Making a new trip replaces the one kept on this phone.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open the kept trip' })).toHaveAttribute('href', '/trip?stops=bogota')
  })

  it('starts again at why after a reload part-way through, and steps the browser left behind fall back to what they need', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter
        initialEntries={[
          '/japan',
          { pathname: '/trip/new', search: '?start=lima' },
          { pathname: '/trip/new', search: '?start=lima', state: { step: 'places', depth: 1 } },
          { pathname: '/trip/new', search: '?start=lima', state: { step: 'nights', depth: 3 } },
        ]}
        initialIndex={3}
      >
        <Routes>
          <Route path="/trip/new" element={<PlanTripPage />} />
          <Route path="*" element={<Landed />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { level: 1, name: "Every stop's prices, in one link." })).toBeVisible()
    expect(screen.queryByText('0 of 0 nights placed')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.getByTestId('landed')).toHaveTextContent('/japan')
  })

  it('ignores a start place that is not published', async () => {
    const user = userEvent.setup()
    renderPlan('/trip/new?start=paris')
    await user.click(screen.getByRole('button', { name: 'Choose your places' }))

    expect(screen.queryByRole('list', { name: "Stops, in the order you'll visit" })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next: dates' })).toBeDisabled()
  })
})
