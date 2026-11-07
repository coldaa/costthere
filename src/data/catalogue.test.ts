import { describe, expect, it } from 'vitest'
import { countries, country, placesForCountry } from './catalogue'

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
    })
  })
})
