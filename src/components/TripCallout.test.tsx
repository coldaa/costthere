import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { decodeTripSearch, tripPath } from '../features/trip/colombia-trip'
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
})
