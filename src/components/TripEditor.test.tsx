import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { addDays, formatDayName, type ColombiaTrip } from '../features/trip/colombia-trip'
import { todayInTripTz } from '../features/trip/itinerary'
import { TripEditor } from './TripEditor'

const empty: ColombiaTrip = { v: 1, stops: [] }
const bogota: ColombiaTrip = {
  v: 1,
  stops: [{ kind: 'catalogue', slug: 'bogota', start: '', end: '' }],
}

async function pickRange(user: ReturnType<typeof userEvent.setup>, start: string, end: string) {
  await user.click(screen.getByRole('button', { name: formatDayName(start) }))
  if (end.slice(0, 7) !== start.slice(0, 7)) {
    await user.click(screen.getByRole('button', { name: 'Next month' }))
  }
  await user.click(screen.getByRole('button', { name: formatDayName(end) }))
}

describe('TripEditor', () => {
  it('saves nights from a start-then-end calendar', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const today = todayInTripTz()
    const tomorrow = addDays(today, 1)

    render(<TripEditor baseline={empty} draft={bogota} onSave={onSave} onCancel={() => {}} />)

    expect(screen.getByRole('button', { name: 'Trip starts' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Trip finishes' })).toBeVisible()
    await pickRange(user, today, tomorrow)
    await user.click(screen.getByRole('button', { name: 'Save trip' }))

    expect(onSave).toHaveBeenCalledWith({
      v: 1,
      stops: [{ kind: 'catalogue', slug: 'bogota', start: today, end: tomorrow }],
    })
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('moves nights between cities without picking dates again', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const today = todayInTripTz()
    const end = addDays(today, 2)

    render(<TripEditor baseline={empty} draft={bogota} onSave={onSave} onCancel={() => {}} />)

    await pickRange(user, today, end)
    await user.click(screen.getByRole('button', { name: 'Add a city' }))
    await user.click(screen.getByRole('option', { name: 'Cartagena' }))
    await user.click(screen.getByRole('button', { name: 'Fewer nights in Bogotá' }))
    await user.click(screen.getByRole('button', { name: 'More nights in Cartagena' }))
    await user.click(screen.getByRole('button', { name: 'Save trip' }))

    expect(onSave).toHaveBeenCalledWith({
      v: 1,
      stops: [
        { kind: 'catalogue', slug: 'bogota', start: today, end: addDays(today, 1) },
        { kind: 'catalogue', slug: 'cartagena', start: addDays(today, 1), end },
      ],
    })
  })

  it('lets someone name Other and shows coming soon for another country', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onCancel = vi.fn()

    render(<TripEditor baseline={empty} draft={empty} onSave={onSave} onCancel={onCancel} />)

    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save trip' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Add a city' }))
    await user.click(screen.getByRole('option', { name: 'Other' }))
    await user.type(screen.getByLabelText('Place name'), 'Santa Marta')
    expect(screen.getByRole('button', { name: 'Remove Santa Marta' })).toBeDisabled()
    await user.hover(screen.getByRole('button', { name: 'Add a country, coming soon' }))

    expect(screen.getByRole('button', { name: 'Add a country, coming soon' })).toHaveClass('is-soon')
    expect(screen.getByText('Multi-country trips coming soon')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save trip' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onCancel).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Save trip' }))
    expect(onSave).toHaveBeenCalledWith({
      v: 1,
      stops: [{ kind: 'other', name: 'Santa Marta', start: '', end: '' }],
    })
  })

  it('keeps reorder and remove quiet until there is a second city', async () => {
    const user = userEvent.setup()

    render(<TripEditor baseline={empty} draft={bogota} onSave={() => {}} onCancel={() => {}} />)

    expect(screen.getByRole('button', { name: 'Move Bogotá up' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move Bogotá down' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remove Bogotá' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Add a city' }))
    await user.click(screen.getByRole('option', { name: 'Palomino' }))

    expect(screen.getByRole('button', { name: 'Move Bogotá up' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move Bogotá down' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Remove Bogotá' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Move Palomino up' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Move Palomino down' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Move Palomino up' }))
    expect(screen.getByRole('button', { name: 'Move Palomino up' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move Bogotá down' })).toBeDisabled()
  })
})
