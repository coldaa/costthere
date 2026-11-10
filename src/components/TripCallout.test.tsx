import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { decodeTripSearch, tripPath } from '../features/trip/trip'
import { TripCallout } from './TripCallout'

function tripFrom(search: string) {
  const decoded = decodeTripSearch(`?stops=${search}`)
  if (!decoded.ok) throw new Error(decoded.message)
  return decoded.trip
}

describe('TripCallout', () => {
  it('links a saved trip from the hub as View your trip', () => {
    const trip = tripFrom('bogota.2026-11-01.2026-11-04~o.Villa de Leyva.2026-11-04.2026-11-08')

    render(<TripCallout stored={{ state: 'ok', trip }} page="hub" onOpen={() => {}} />)

    const card = screen.getByRole('link', { name: 'View your trip' })
    expect(card).toHaveAttribute('href', tripPath(trip))
    expect(screen.getByText('1 Nov 2026 to 8 Nov 2026')).toBeVisible()
    expect(screen.getByText('Bogotá, Villa de Leyva')).toBeVisible()
    expect(card.querySelector('img')).toHaveAttribute('src', '/plan-trip.png')
    expect(screen.queryByRole('button', { name: 'View your trip' })).not.toBeInTheDocument()
  })

  it('still opens the editor from a city page', () => {
    const trip = tripFrom('bogota')

    render(<TripCallout stored={{ state: 'ok', trip }} page="bogota" onOpen={() => {}} />)

    expect(screen.getByRole('button', { name: 'Trip: dates not set' })).toBeVisible()
    expect(screen.queryByRole('link', { name: 'View your trip' })).not.toBeInTheDocument()
  })

  it('offers to add a Peru place to a Colombia trip', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    const trip = tripFrom('bogota')

    render(<TripCallout stored={{ state: 'ok', trip }} page="cusco" onOpen={onOpen} />)

    expect(screen.getByText('Add Cusco to your trip')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Trip: dates not set' }))
    expect(onOpen).toHaveBeenCalledWith('add')
  })

  it('offers to start a trip from a Japan place', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()

    render(<TripCallout stored={{ state: 'empty' }} page="kyoto" onOpen={onOpen} />)

    await user.click(screen.getByRole('button', { name: 'Plan a trip' }))
    expect(onOpen).toHaveBeenCalledWith('start')
  })

  it('links today’s stop to its own country’s page', () => {
    const trip = tripFrom('kyoto~bogota')

    render(<TripCallout stored={{ state: 'ok', trip }} page="bogota" onOpen={() => {}} />)

    expect(screen.getByRole('link', { name: 'Prices for today in Kyoto' })).toHaveAttribute('href', '/japan/kyoto')
  })
})
