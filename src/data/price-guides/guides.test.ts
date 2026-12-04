import { describe, expect, it } from 'vitest'
import { placesForCountry } from '../catalogue'
import { CARTAGENA_DAY, dayTotal as scriptDayTotal } from '../../../scripts/render-guides.mjs'
import { CITY_ITEM_IDS, countryAverages, dayTotal, getGuide, TREK_ITEM_IDS } from './index'

const CITY_DESTINATIONS = [
  'bogota',
  'cali',
  'palomino',
  'cartagena',
  'salento',
  'medellin',
  'minca',
  'santa-marta',
  'tokyo',
  'kyoto',
  'osaka',
  'hiroshima',
  'cusco',
  'arequipa',
  'huacachina',
  'lima',
]

const TREK_DESTINATIONS = ['salkantay', 'colca']

describe('price guides', () => {
  it('covers every published place', () => {
    const expected = [
      ...placesForCountry('colombia'),
      ...placesForCountry('japan'),
      ...placesForCountry('peru'),
    ].map((place) => place.id)

    expect(expected.map((id) => getGuide(id).destinationId)).toEqual(expected)
  })

  it('gives city guides the travel basket with ranges and context', () => {
    for (const id of CITY_DESTINATIONS) {
      const guide = getGuide(id)
      const itemIds = guide.items.map((item) => item.id)
      // Huacachina has no sourced bus or app fare yet: its one ride is the taxi to Ica.
      const basket = CITY_ITEM_IDS.filter((item) => !(id === 'huacachina' && item === 'transit'))
      expect(itemIds).toEqual(expect.arrayContaining(basket))
      expect(guide.reviewDate).toBe(
        id === 'cartagena' || id === 'lima' || id === 'cusco' ? '2026-10' : '2026-11',
      )
      expect(guide.sources.length).toBeGreaterThan(0)

      for (const source of guide.sources) {
        expect(source.title.length).toBeGreaterThan(3)
        expect(source.url).toMatch(/^https:\/\//)
      }

      for (const item of guide.items) {
        const priced = 'bands' in item && item.bands ? item.bands : [item]
        for (const span of priced) {
          expect(span.high).toBeGreaterThanOrEqual(span.low)
          expect(span.low).toBeGreaterThan(0)
          const line = 'buys' in span ? span.buys : span.context
          expect(line.length).toBeGreaterThan(12)
        }
      }
    }
  })

  it('averages shared city prices for a country and ignores treks', () => {
    const coffee = countryAverages('colombia').find((item) => item.id === 'coffee')
    const peruCoffee = countryAverages('peru').find((item) => item.id === 'coffee')

    const lunch = countryAverages('colombia').find((item) => item.id === 'lunch')
    expect(coffee).toEqual({
      id: 'coffee',
      label: 'Coffee',
      amount: 10579,
    })
    expect(lunch).toEqual({
      id: 'lunch',
      label: 'Casual lunch',
      amount: 18625,
    })
    expect(peruCoffee).toEqual({
      id: 'coffee',
      label: 'Coffee',
      amount: 11.18,
    })
    expect(countryAverages('colombia').map((item) => item.id)).toEqual(['coffee', 'lunch', 'beer', 'dinner'])
    expect(countryAverages('peru').some((item) => item.id === 'meal')).toBe(false)
    expect(countryAverages('japan').map((item) => item.id)).toEqual(['coffee', 'lunch', 'beer', 'dinner'])
    expect(() => countryAverages('france')).toThrow('Unknown country france')
  })

  it('averages the checked city prices, and leaves treks out', () => {
    const colombia = countryAverages('colombia')
    expect(colombia.find((item) => item.id === 'beer')).toEqual({
      id: 'beer',
      label: 'Local beer',
      amount: 9500,
    })
    expect(colombia.find((item) => item.id === 'dinner')).toEqual({
      id: 'dinner',
      label: 'Typical dinner',
      amount: 41688,
    })
    expect(colombia.find((item) => item.id === 'lunch')).toEqual({
      id: 'lunch',
      label: 'Casual lunch',
      amount: 18625,
    })
    expect(countryAverages('peru').some((item) => item.id === 'meal')).toBe(false)
    expect(countryAverages('peru').find((item) => item.id === 'coffee')?.amount).toBe(11.18)
  })

  it('leaves Salkantay trek items out of Peru country averages', () => {
    expect(countryAverages('peru').map((item) => item.id)).toEqual(['coffee', 'lunch', 'beer', 'dinner'])
    expect(getGuide('salkantay').items.map((item) => item.id)).toEqual(
      expect.arrayContaining(['meal', 'water', 'snack', 'tip', 'extra', 'entrance', 'gate', 'transit', 'package']),
    )
    for (const id of ['meal', 'snack', 'tip', 'extra', 'entrance', 'gate', 'transit', 'package']) {
      expect(countryAverages('peru').some((item) => item.id === id)).toBe(false)
    }
  })

  it('adds a Cartagena day of coffee, lunch, two beers, a taxi, and dinner', () => {
    const items = getGuide('cartagena').items
    const total = dayTotal(items, CARTAGENA_DAY)

    expect(total).toEqual(scriptDayTotal(items, CARTAGENA_DAY))
    expect(total.low).toBe(113250)
    expect(total.high).toBe(169300)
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
