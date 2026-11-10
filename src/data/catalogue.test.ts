import { describe, expect, it } from 'vitest'
import { FALLBACK_RATES } from '../features/rates/fallback-rates'
import { foldName } from '../features/trip/trip'
import { countries, country, placesForCountry, publishedPlaces } from './catalogue'

function repeated(values: string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))]
}

describe('catalogue', () => {
  it('publishes the countries that have a country file', () => {
    expect(countries().map((country) => country.slug)).toEqual(['colombia', 'japan', 'peru'])
  })

  it('lists a country’s places by name, including treks', () => {
    expect(placesForCountry('colombia').map((place) => place.id)).toEqual([
      'bogota',
      'cali',
      'cartagena',
      'medellin',
      'minca',
      'palomino',
      'salento',
      'santa-marta',
    ])
    expect(placesForCountry('japan').map((place) => place.id)).toEqual([
      'furano',
      'hakuba',
      'hiroshima',
      'kyoto',
      'niseko',
      'nozawa-onsen',
      'osaka',
      'rusutsu',
      'shiga-kogen',
      'tokyo',
    ])
    expect(placesForCountry('peru').map((place) => place.id)).toEqual([
      'arequipa',
      'colca',
      'cusco',
      'huacachina',
      'lima',
      'salkantay',
    ])
    expect(placesForCountry('peru').find((place) => place.id === 'salkantay')?.kind).toBe('trek')
  })

  it('returns nothing for a country that is not published', () => {
    expect(placesForCountry('france')).toEqual([])
    expect(country('france')).toBeNull()
  })

  it('keeps currency, symbol, minor units, timezone, and currency name from the country file', () => {
    expect(country('peru')).toEqual({
      slug: 'peru',
      name: 'Peru',
      currency: 'PEN',
      currencyName: 'Peruvian sol',
      symbol: 'S/',
      minorUnits: 2,
      timezone: 'America/Lima',
      offer: expect.objectContaining({ partner: 'Airalo', product: 'eSIM' }),
    })
    expect(country('colombia')).toMatchObject({
      currency: 'COP',
      currencyName: 'Colombian peso',
      symbol: 'COP',
      minorUnits: 0,
      timezone: 'America/Bogota',
    })
    expect(country('japan')).toEqual({
      slug: 'japan',
      name: 'Japan',
      currency: 'JPY',
      currencyName: 'Japanese yen',
      symbol: '¥',
      minorUnits: 0,
      timezone: 'Asia/Tokyo',
      offer: expect.objectContaining({ partner: 'Airalo', product: 'eSIM' }),
    })
  })

  describe('guards for multi-country trips', () => {
    it('gives every published place a slug no other place in any country uses', () => {
      expect(repeated(publishedPlaces().map((place) => place.slug))).toEqual([])
    })

    it('gives every published place a name that folds to no other place name in any country', () => {
      expect(repeated(publishedPlaces().map((place) => foldName(place.name)))).toEqual([])
    })

    it('has a fallback rate for every published country’s currency', () => {
      const quotes: Record<string, unknown> = FALLBACK_RATES
      const missing = countries()
        .map((published) => published.currency)
        .filter((currency) => {
          const quote = quotes[currency.toLowerCase()]
          return !(typeof quote === 'number' && quote > 0)
        })
      expect(missing).toEqual([])
    })
  })
})
