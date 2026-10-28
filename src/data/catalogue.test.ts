import { describe, expect, it } from 'vitest'
import { countries, placesForCountry } from './catalogue'

describe('catalogue', () => {
  it('publishes the countries that have a country file', () => {
    expect(countries().map((country) => country.slug)).toEqual(['colombia', 'peru'])
  })

  it('lists a country’s places by name, including treks', () => {
    expect(placesForCountry('colombia').map((place) => place.id)).toEqual([
      'bogota',
      'cartagena',
      'medellin',
      'palomino',
      'salento',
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
    expect(placesForCountry('japan')).toEqual([])
  })
})
