import { describe, expect, it } from 'vitest'
import {
  countryForDate,
  destinationForDate,
  destinationsForCountry,
  todayInTripTz,
} from './itinerary'

describe('countryForDate', () => {
  it('defaults to Colombia through 4 October 2026', () => {
    expect(countryForDate('2026-09-14')).toBe('colombia')
    expect(countryForDate('2026-10-04')).toBe('colombia')
  })

  it('defaults to Peru from 5 October 2026', () => {
    expect(countryForDate('2026-10-05')).toBe('peru')
    expect(countryForDate('2026-10-23')).toBe('peru')
  })
})

describe('destinationForDate arriving-destination rule', () => {
  it('uses Bogotá before the Palomino changeover', () => {
    expect(destinationForDate('2026-09-19').id).toBe('bogota')
    expect(destinationForDate('2026-09-20').id).toBe('bogota')
  })

  it('uses the arriving destination on shared travel days', () => {
    expect(destinationForDate('2026-09-21').id).toBe('palomino')
    expect(destinationForDate('2026-09-26').id).toBe('cartagena')
    expect(destinationForDate('2026-09-27').id).toBe('salento')
    expect(destinationForDate('2026-10-02').id).toBe('medellin')
    expect(destinationForDate('2026-10-08').id).toBe('salkantay')
    expect(destinationForDate('2026-10-12').id).toBe('cusco')
    expect(destinationForDate('2026-10-13').id).toBe('arequipa')
    expect(destinationForDate('2026-10-15').id).toBe('colca')
    expect(destinationForDate('2026-10-21').id).toBe('lima')
  })

  it('keeps Medellín through 4 October and Cusco from 5 October', () => {
    expect(destinationForDate('2026-10-04').id).toBe('medellin')
    expect(destinationForDate('2026-10-05').id).toBe('cusco')
    expect(destinationForDate('2026-10-07').id).toBe('cusco')
  })

  it('keeps Colca on 18 October and Huacachina from 19 October', () => {
    expect(destinationForDate('2026-10-18').id).toBe('colca')
    expect(destinationForDate('2026-10-19').id).toBe('huacachina')
  })

  it('falls back to the first or last stop outside the itinerary', () => {
    expect(destinationForDate('2026-09-14').id).toBe('bogota')
    expect(destinationForDate('2026-10-24').id).toBe('lima')
  })
})

describe('destinationsForCountry', () => {
  it('returns only Colombia stops for Colombia', () => {
    expect(destinationsForCountry('colombia').map((stop) => stop.id)).toEqual([
      'bogota',
      'palomino',
      'cartagena',
      'salento',
      'medellin',
    ])
  })

  it('returns Peru stops including trek and canyon guides', () => {
    expect(destinationsForCountry('peru').map((stop) => stop.id)).toEqual([
      'cusco',
      'salkantay',
      'arequipa',
      'colca',
      'huacachina',
      'lima',
    ])
  })
})

describe('todayInTripTz', () => {
  it('formats the trip-timezone calendar date as YYYY-MM-DD', () => {
    const noonBogota = new Date('2026-10-04T17:00:00.000Z')
    expect(todayInTripTz(noonBogota)).toBe('2026-10-04')
  })
})
