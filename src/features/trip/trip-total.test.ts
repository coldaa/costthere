import { describe, expect, it } from 'vitest'
import type { SpendLine } from '../place/daily-spend'
import type { RateSnapshot } from '../rates/fallback-rates'
import { decodeTripSearch } from './trip'
import { tripTotal } from './trip-total'

// Round rates so every expected figure below can be worked out by hand.
const RATES: RateSnapshot = {
  date: '2026-11-10',
  fetchedAt: '2026-11-10T12:00:00.000Z',
  cop: 4000,
  pen: 4,
  gbp: 0.8,
  eur: 0.9,
  cad: 1.4,
  aud: 1.5,
  jpy: 150,
  vnd: 25000,
}

const COFFEE: SpendLine[] = [{ item: 'coffee', band: null, quantity: 1 }]
const LUNCH: SpendLine[] = [{ item: 'lunch', band: 'budget', quantity: 1 }]

function tripFrom(stops: string) {
  const decoded = decodeTripSearch(`?stops=${stops}`)
  if (!decoded.ok) throw new Error(decoded.message)
  return decoded.trip
}

function spends(bySlug: Record<string, SpendLine[]>) {
  return (slug: string) => bySlug[slug] ?? []
}

describe('tripTotal', () => {
  it('counts Cusco and names Quito and Bogotá as not counted', () => {
    const trip = tripFrom(
      'cusco.2026-12-03.2026-12-08~o.Quito.2026-12-08.2026-12-11~bogota.2026-12-11.2026-12-14',
    )

    const total = tripTotal(trip, spends({ cusco: COFFEE }), RATES, 'GBP')

    expect(total.countries).toHaveLength(1)
    expect(total.countries[0].country.slug).toBe('peru')
    // Cusco coffee is PEN 8 to 15 a day, for 5 nights.
    expect(total.countries[0].stops).toEqual([
      { slug: 'cusco', name: 'Cusco', nights: 5, dayLow: 8, dayHigh: 15, low: 40, high: 75 },
    ])
    expect(total.countries[0].low).toBe(40)
    expect(total.countries[0].high).toBe(75)
    expect(total.notCounted).toEqual([
      { name: 'Quito', reason: 'other', href: null },
      { name: 'Bogotá', reason: 'no-spend', href: '/colombia/bogota' },
    ])
    // PEN 40 to 75 at 4 PEN and 0.8 GBP to the dollar.
    expect(total.home?.low).toBeCloseTo(8)
    expect(total.home?.high).toBeCloseTo(15)
  })

  it('converts two countries separately and sums them in home currency', () => {
    const trip = tripFrom('cusco.2026-12-03.2026-12-08~bogota.2026-12-08.2026-12-10')

    const total = tripTotal(trip, spends({ cusco: COFFEE, bogota: LUNCH }), RATES, 'GBP')

    expect(total.countries.map((subtotal) => [subtotal.country.slug, subtotal.low, subtotal.high])).toEqual([
      ['peru', 40, 75],
      // Bogotá's budget lunch is COP 12,000 to 22,000 a day, for 2 nights.
      ['colombia', 24000, 44000],
    ])
    expect(total.notCounted).toEqual([])
    // £8 to £15 from Peru, plus £4.80 to £8.80 from Colombia.
    expect(total.home?.low).toBeCloseTo(12.8)
    expect(total.home?.high).toBeCloseTo(23.8)
  })

  it('orders countries by first appearance on the trip, not by first counted stop', () => {
    const trip = tripFrom('cartagena.2026-12-01.2026-12-03~cusco.2026-12-03.2026-12-08~bogota.2026-12-08.2026-12-10')

    const total = tripTotal(trip, spends({ cusco: COFFEE, bogota: LUNCH }), RATES, 'GBP')

    expect(total.countries.map((subtotal) => subtotal.country.slug)).toEqual(['colombia', 'peru'])
  })

  it('keeps local subtotals and gives no home figure without a rate snapshot', () => {
    const trip = tripFrom('cusco.2026-12-03.2026-12-08')

    const total = tripTotal(trip, spends({ cusco: COFFEE }), null, 'GBP')

    expect(total.countries.map((subtotal) => [subtotal.country.slug, subtotal.low, subtotal.high])).toEqual([['peru', 40, 75]])
    expect(total.home).toBeNull()
  })

  it('names a stop with no dates, or zero nights, as no-nights', () => {
    const trip = tripFrom('lima~cusco.2026-12-03.2026-12-03')

    const total = tripTotal(trip, spends({ lima: COFFEE, cusco: COFFEE }), RATES, 'GBP')

    expect(total.countries).toEqual([])
    expect(total.notCounted).toEqual([
      { name: 'Lima', reason: 'no-nights', href: '/peru/lima' },
      { name: 'Cusco', reason: 'no-nights', href: '/peru/cusco' },
    ])
    expect(total.home).toBeNull()
  })

  it('treats spend lines that no longer price an item as no daily spend', () => {
    const trip = tripFrom('cusco.2026-12-03.2026-12-05')

    const total = tripTotal(trip, spends({ cusco: [{ item: 'gone', band: null, quantity: 1 }] }), RATES, 'GBP')

    expect(total.notCounted).toEqual([{ name: 'Cusco', reason: 'no-spend', href: '/peru/cusco' }])
  })
})
