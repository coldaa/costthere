import { describe, expect, it } from 'vitest'
import { destinationsForCountry, type DestinationId } from '../../features/trip/itinerary'
import { CARTAGENA_DAY, dayTotal as scriptDayTotal } from '../../../scripts/render-guides.mjs'
import { CITY_ITEM_IDS, countryAverages, dayTotal, getGuide, TREK_ITEM_IDS } from './index'

const CITY_DESTINATIONS: DestinationId[] = [
  'bogota',
  'palomino',
  'cartagena',
  'salento',
  'medellin',
  'cusco',
  'arequipa',
  'huacachina',
  'lima',
]

const TREK_DESTINATIONS: DestinationId[] = ['salkantay', 'colca']

describe('price guides', () => {
  it('covers every itinerary destination', () => {
    const expected = [
      ...destinationsForCountry('colombia'),
      ...destinationsForCountry('peru'),
    ].map((stop) => stop.id)

    expect(expected.map((id) => getGuide(id).destinationId)).toEqual(expected)
  })

  it('gives city guides the travel basket with ranges and context', () => {
    for (const id of CITY_DESTINATIONS) {
      const guide = getGuide(id)
      const itemIds = guide.items.map((item) => item.id)
      expect(itemIds).toEqual(expect.arrayContaining([...CITY_ITEM_IDS]))
      expect(guide.reviewDate).toBe('2026-09')
      expect(guide.sources.length).toBeGreaterThan(0)

      for (const source of guide.sources) {
        expect(source.title.length).toBeGreaterThan(3)
        expect(source.url).toMatch(/^https:\/\//)
      }

      for (const item of guide.items) {
        expect(item.high).toBeGreaterThanOrEqual(item.low)
        expect(item.low).toBeGreaterThan(0)
        expect(item.context.length).toBeGreaterThan(12)
      }
    }
  })

  it('averages shared city prices for a country and ignores treks', () => {
    const coffee = countryAverages('colombia').find((item) => item.id === 'coffee')
    const cities = destinationsForCountry('colombia').map((stop) => getGuide(stop.id))
    const lows = cities.map((guide) => guide.items.find((item) => item.id === 'coffee')!.low)
    const highs = cities.map((guide) => guide.items.find((item) => item.id === 'coffee')!.high)
    const mean = (values: number[]) => Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)

    expect(coffee).toEqual({
      id: 'coffee',
      label: 'Coffee',
      low: mean(lows),
      high: mean(highs),
    })
    expect(countryAverages('colombia').map((item) => item.id)).toEqual(['coffee', 'lunch', 'beer', 'dinner'])
    expect(countryAverages('peru').some((item) => item.id === 'meal')).toBe(false)
  })

  it('adds a Cartagena day of coffee, lunch, two beers, a taxi, and dinner', () => {
    const items = getGuide('cartagena').items
    const total = dayTotal(items, CARTAGENA_DAY)

    expect(total).toEqual(scriptDayTotal(items, CARTAGENA_DAY))
    expect(total.low).toBe(81000)
    expect(total.high).toBe(206000)
    expect(total.rows.find((row) => row.id === 'beer')?.label).toBe('Two local beers')
  })

  it('gives trek and canyon guides the trail extras basket', () => {
    for (const id of TREK_DESTINATIONS) {
      const guide = getGuide(id)
      const itemIds = guide.items.map((item) => item.id)
      expect(itemIds).toEqual(expect.arrayContaining([...TREK_ITEM_IDS]))
      expect(guide.sources.length).toBeGreaterThan(0)
    }
  })
})
