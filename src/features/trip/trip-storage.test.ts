import { describe, expect, it } from 'vitest'
import { encodeTrip, type Trip } from './trip'
import { clearStoredTrip, TRIP_STORAGE_KEY, readStoredTrip, writeStoredTrip } from './trip-storage'

function memory() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value)
    },
    removeItem: (key: string) => {
      values.delete(key)
    },
  }
}

const trip: Trip = {
  v: 1,
  stops: [
    { kind: 'catalogue', slug: 'bogota', start: '2026-11-01', end: '2026-11-04' },
    { kind: 'other', name: 'Villa de Leyva', start: '2026-11-04', end: '2026-11-08' },
  ],
}

describe('trip storage', () => {
  it('round-trips a catalogue stop and an Other stop', () => {
    const storage = memory()
    writeStoredTrip(trip, storage)
    const read = readStoredTrip(storage)
    expect(read.state).toBe('ok')
    expect(read.state === 'ok' && encodeTrip(read.trip)).toBe(encodeTrip(trip))
    expect(storage.getItem(TRIP_STORAGE_KEY)).toContain('Villa de Leyva')
  })

  it('opens a trip kept under the historical key', () => {
    const storage = memory()
    storage.setItem('trip-money.colombia-trip.v1', JSON.stringify(trip))
    const read = readStoredTrip(storage)
    expect(read.state === 'ok' && encodeTrip(read.trip)).toBe(encodeTrip(trip))
  })

  it('reports an empty key, broken JSON, a Peru slug, and an Other name that is really Bogotá', () => {
    const storage = memory()
    expect(readStoredTrip(storage)).toEqual({ state: 'empty' })

    storage.setItem(TRIP_STORAGE_KEY, '{')
    expect(readStoredTrip(storage)).toEqual({ state: 'invalid' })

    storage.setItem(
      TRIP_STORAGE_KEY,
      JSON.stringify({ v: 1, stops: [{ kind: 'catalogue', slug: 'cusco', start: '', end: '' }] }),
    )
    expect(readStoredTrip(storage)).toEqual({ state: 'invalid' })

    storage.setItem(
      TRIP_STORAGE_KEY,
      JSON.stringify({ v: 1, stops: [{ kind: 'other', name: 'Bogotá', start: '', end: '' }] }),
    )
    expect(readStoredTrip(storage)).toEqual({ state: 'invalid' })
  })

  it('clears the key', () => {
    const storage = memory()
    writeStoredTrip(trip, storage)
    clearStoredTrip(storage)
    expect(readStoredTrip(storage)).toEqual({ state: 'empty' })
  })
})
