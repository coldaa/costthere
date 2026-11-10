import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { addDays, formatDay, formatDayName, type Trip } from '../features/trip/trip'
import { todayOnThisPhone } from '../features/trip/today'
import { TripEditor } from './TripEditor'

const empty: Trip = { v: 1, stops: [] }
const bogota: Trip = {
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

function summaryName(from: string, to: string, nights: number) {
  const dates =
    from.slice(0, 4) === to.slice(0, 4)
      ? `${formatDay(from).replace(/ \d{4}$/, '')} → ${formatDay(to)}`
      : `${formatDay(from)} → ${formatDay(to)}`
  return `${dates}, ${nights} ${nights === 1 ? 'night' : 'nights'}`
}

describe('TripEditor', () => {
  it('shows each catalogue stop’s country under its name, in list order', () => {
    const draft: Trip = {
      v: 1,
      stops: [
        { kind: 'catalogue', slug: 'cusco', start: '', end: '' },
        { kind: 'catalogue', slug: 'bogota', start: '', end: '' },
        { kind: 'other', name: 'Quito', start: '', end: '' },
      ],
    }

    render(<TripEditor baseline={draft} draft={draft} onSave={() => {}} onCancel={() => {}} />)

    const rows = screen.getAllByRole('listitem').filter((row) => row.classList.contains('trip-stop'))
    expect(rows).toHaveLength(3)
    expect(within(rows[0]).getByText('Cusco')).toBeVisible()
    expect(within(rows[0]).getByText('Peru')).toBeVisible()
    expect(within(rows[1]).getByText('Bogotá')).toBeVisible()
    expect(within(rows[1]).getByText('Colombia')).toBeVisible()
    expect(within(rows[2]).queryByText(/^(Peru|Colombia|Japan)$/)).not.toBeInTheDocument()
  })

  it('groups "Add a place" by country, omits places on the draft, and keeps Other last', async () => {
    const user = userEvent.setup()
    const draft: Trip = {
      v: 1,
      stops: [
        { kind: 'catalogue', slug: 'cusco', start: '', end: '' },
        { kind: 'catalogue', slug: 'bogota', start: '', end: '' },
      ],
    }

    render(<TripEditor baseline={draft} draft={draft} onSave={() => {}} onCancel={() => {}} />)

    expect(screen.getByRole('dialog', { name: 'Your trip' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add a country/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add a place' }))

    const menu = screen.getByRole('listbox', { name: 'Add a place' })
    const groups = within(menu).getAllByRole('group')
    expect(groups.map((group) => group.getAttribute('aria-label'))).toEqual(['Colombia', 'Japan', 'Peru'])
    const colombia = within(menu).getByRole('group', { name: 'Colombia' })
    const peru = within(menu).getByRole('group', { name: 'Peru' })
    expect(within(colombia).getByText('Colombia')).toBeVisible()
    expect(within(colombia).queryByRole('option', { name: 'Bogotá' })).not.toBeInTheDocument()
    expect(within(colombia).getByRole('option', { name: 'Cartagena' })).toBeVisible()
    expect(within(peru).queryByRole('option', { name: 'Cusco' })).not.toBeInTheDocument()
    expect(within(peru).getByRole('option', { name: 'Lima' })).toBeVisible()
    expect(within(menu).getByRole('group', { name: 'Japan' })).toContainElement(screen.getByRole('option', { name: 'Kyoto' }))
    const options = within(menu).getAllByRole('option')
    expect(options.at(-1)).toHaveAccessibleName('Other')
  })

  it('leaves out a country whose places are all on the draft', async () => {
    const user = userEvent.setup()
    const slugs = ['arequipa', 'colca', 'cusco', 'huacachina', 'lima', 'salkantay']
    const draft: Trip = {
      v: 1,
      stops: slugs.map((slug) => ({ kind: 'catalogue' as const, slug, start: '', end: '' })),
    }

    render(<TripEditor baseline={draft} draft={draft} onSave={() => {}} onCancel={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Add a place' }))

    const menu = screen.getByRole('listbox', { name: 'Add a place' })
    expect(within(menu).queryByRole('group', { name: 'Peru' })).not.toBeInTheDocument()
    expect(within(menu).getByRole('group', { name: 'Colombia' })).toBeInTheDocument()
  })

  it('saves nights from a start-then-end calendar', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const today = todayOnThisPhone()
    const tomorrow = addDays(today, 1)

    render(<TripEditor baseline={empty} draft={bogota} onSave={onSave} onCancel={() => {}} />)

    expect(screen.getByRole('button', { name: 'Select start' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Trip finishes' })).not.toBeInTheDocument()
    await pickRange(user, today, tomorrow)
    expect(screen.getByRole('button', { name: summaryName(today, tomorrow, 1) })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Save trip' }))

    expect(onSave).toHaveBeenCalledWith({
      v: 1,
      stops: [{ kind: 'catalogue', slug: 'bogota', start: today, end: tomorrow }],
    })
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('blocks past dates and previews later nights on hover', async () => {
    const user = userEvent.setup()
    const today = todayOnThisPhone()
    const yesterday = addDays(today, -1)
    const end = addDays(today, 2)

    render(<TripEditor baseline={empty} draft={bogota} onSave={() => {}} onCancel={() => {}} />)

    expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled()
    if (yesterday.slice(0, 7) === today.slice(0, 7)) {
      expect(screen.getByRole('button', { name: formatDayName(yesterday) })).toBeDisabled()
    }

    await user.click(screen.getByRole('button', { name: formatDayName(today) }))
    const endInView = end.slice(0, 7) === today.slice(0, 7)
    if (!endInView) await user.click(screen.getByRole('button', { name: 'Next month' }))
    await user.hover(screen.getByRole('button', { name: formatDayName(end) }))

    expect(screen.getByRole('button', { name: formatDayName(end) })).toHaveClass('is-end')
    expect(screen.getByRole('button', { name: summaryName(today, end, 2) })).toBeVisible()
    if (endInView) {
      expect(screen.getByRole('button', { name: formatDayName(addDays(today, 1)) })).toHaveClass('is-between')
    }
  })

  it('moves nights between cities without picking dates again', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const today = todayOnThisPhone()
    const end = addDays(today, 2)

    render(<TripEditor baseline={empty} draft={bogota} onSave={onSave} onCancel={() => {}} />)

    await pickRange(user, today, end)
    await user.click(screen.getByRole('button', { name: 'Add a place' }))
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

  it('lets someone name Other', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onCancel = vi.fn()

    render(<TripEditor baseline={empty} draft={empty} onSave={onSave} onCancel={onCancel} />)

    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save trip' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Add a place' }))
    await user.click(screen.getByRole('option', { name: 'Other' }))
    await user.type(screen.getByLabelText('Place name'), 'Villa de Leyva')
    expect(screen.getByRole('button', { name: 'Remove Villa de Leyva' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Save trip' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onCancel).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Save trip' }))
    expect(onSave).toHaveBeenCalledWith({
      v: 1,
      stops: [{ kind: 'other', name: 'Villa de Leyva', start: '', end: '' }],
    })
  })

  it('keeps reorder and remove quiet until there is a second city', async () => {
    const user = userEvent.setup()

    render(<TripEditor baseline={empty} draft={bogota} onSave={() => {}} onCancel={() => {}} />)

    expect(screen.getByRole('button', { name: 'Move Bogotá up' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move Bogotá down' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remove Bogotá' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Add a place' }))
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
