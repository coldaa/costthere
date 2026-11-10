import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { country } from '../data/catalogue'
import type { PriceItem } from '../data/price-guides/types'
import type { SpendLine } from '../features/place/daily-spend'
import { DailySpend } from './DailySpend'

const colombiaCountry = country('colombia')
if (!colombiaCountry) throw new Error('Colombia is not published')

const items: PriceItem[] = [
  {
    id: 'beer',
    label: 'Local beer',
    bands: [
      { name: 'budget', low: 3500, high: 6000, buys: 'A bottle from a neighbourhood tienda.' },
      { name: 'mid-range', low: 10000, high: 18000, buys: 'The same beers in a tourist bar.' },
    ],
  },
  { id: 'taxi', label: 'Short taxi', low: 12250, high: 18300, context: 'A one-neighbourhood hop.' },
]

function renderDay(lines: SpendLine[], extra: Partial<Parameters<typeof DailySpend>[0]> = {}) {
  const onChange = vi.fn()
  render(
    <DailySpend
      placeName="Cartagena"
      items={items}
      country={colombiaCountry}
      rates={null}
      home="GBP"
      lines={lines}
      onChange={onChange}
      nights={0}
      trip={null}
      {...extra}
    />,
  )
  return onChange
}

describe('DailySpend', () => {
  it('shows nothing until a line is added', () => {
    renderDay([])
    expect(screen.queryByRole('region', { name: 'Your day in Cartagena' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Daily spend/ })).not.toBeInTheDocument()
  })

  it('totals the day and changes a quantity from the tally', async () => {
    const onChange = renderDay([
      { item: 'beer', band: 'budget', quantity: 2 },
      { item: 'taxi', band: null, quantity: 1 },
    ])
    const day = screen.getByRole('region', { name: 'Your day in Cartagena' })
    expect(within(day).getByText('COP 7,000 to 12,000')).toBeVisible()
    expect(within(day).getByText('COP 3,500 to 6,000 each')).toBeVisible()
    expect(day).toHaveTextContent('COP 19,250 to 30,300 a day')
    expect(screen.getByRole('button', { name: /Daily spend/ })).toHaveTextContent('COP 19,250 to 30,300')

    await userEvent.click(within(day).getByRole('button', { name: 'One more: Local beer, Budget' }))
    expect(onChange).toHaveBeenLastCalledWith([
      { item: 'beer', band: 'budget', quantity: 3 },
      { item: 'taxi', band: null, quantity: 1 },
    ])
    await userEvent.click(within(day).getByRole('button', { name: 'Remove Short taxi' }))
    expect(onChange).toHaveBeenLastCalledWith([{ item: 'beer', band: 'budget', quantity: 2 }])
  })

  it('multiplies the day by the nights on the trip', () => {
    renderDay([{ item: 'taxi', band: null, quantity: 1 }], {
      nights: 3,
      trip: { kind: 'link', label: 'Open your trip', href: '/trip?stops=cartagena' },
    })
    const day = screen.getByRole('region', { name: 'Your day in Cartagena' })
    expect(within(day).getByText('3 nights on your trip')).toBeVisible()
    expect(within(day).getByText('COP 36,750 to 54,900')).toBeVisible()
    expect(within(day).getByRole('link', { name: 'Open your trip' })).toHaveAttribute('href', '/trip?stops=cartagena')
  })

  it('offers a trip when the place has no nights yet', async () => {
    const onClick = vi.fn()
    renderDay([{ item: 'taxi', band: null, quantity: 1 }], {
      trip: { kind: 'button', label: 'Start a trip with Cartagena', onClick },
    })
    expect(screen.getByText(/this becomes the cost of your stay/)).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Start a trip with Cartagena' }))
    expect(onClick).toHaveBeenCalled()
  })
})
