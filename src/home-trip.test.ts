import { afterEach, describe, expect, it } from 'vitest'
import { decodeTripSearch, tripPath } from './features/trip/colombia-trip'
import { writeStoredTrip } from './features/trip/trip-storage'
import { mountSavedTrip } from './home-trip'

function tripFrom(search: string) {
  const decoded = decodeTripSearch(`?stops=${search}`)
  if (!decoded.ok) throw new Error(decoded.message)
  return decoded.trip
}

describe('mountSavedTrip', () => {
  afterEach(() => {
    localStorage.clear()
    document.body.innerHTML = ''
  })

  it('shows View your trip from the saved trip', () => {
    const trip = tripFrom('bogota.2026-11-01.2026-11-04~o.Villa de Leyva')
    writeStoredTrip(trip)
    document.body.innerHTML = '<div id="saved-trip" hidden></div>'

    mountSavedTrip()

    const mount = document.getElementById('saved-trip')
    const card = mount?.querySelector('a')
    expect(mount?.hidden).toBe(false)
    expect(card?.getAttribute('href')).toBe(tripPath(trip))
    expect(card?.textContent).toContain('View your trip')
    expect(card?.textContent).toContain('1 Nov 2026 to 4 Nov 2026')
    expect(card?.textContent).toContain('Bogotá, Villa de Leyva')
    expect(card?.querySelector('img')).toHaveAttribute('src', '/plan-trip.png')
  })

  it('leaves the mount hidden when this phone has no trip', () => {
    document.body.innerHTML = '<div id="saved-trip" hidden></div>'

    mountSavedTrip()

    const mount = document.getElementById('saved-trip')
    expect(mount?.hidden).toBe(true)
    expect(mount?.innerHTML).toBe('')
  })
})
