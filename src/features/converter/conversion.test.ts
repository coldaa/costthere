import { describe, expect, it } from 'vitest'
import { country, type CatalogueCountry } from '../../data/catalogue'
import { formatGbp, formatLocal, formatRange, homeToLocal, localToHome, parseAmount, usdToHome } from './conversion'

const RATES = {
  date: '2026-10-27',
  fetchedAt: '2026-10-27T12:00:00.000Z',
  cop: 3154.42,
  pen: 3.4453,
  gbp: 0.74813,
  eur: 0.89247,
  cad: 1.401,
  aud: 1.4241,
  jpy: 157.57,
  vnd: 25806,
}

function published(slug: string): CatalogueCountry {
  const found = country(slug)
  if (!found) throw new Error(`${slug} is not published`)
  return found
}

const colombia = published('colombia')
const peru = published('peru')

const yen: CatalogueCountry = {
  slug: 'yen-fixture',
  name: 'Yen fixture',
  currency: 'JPY',
  currencyName: 'Yen',
  symbol: '¥',
  minorUnits: 3,
  timezone: 'Asia/Tokyo',
}

describe('homeToLocal', () => {
  it('converts dollars into whole pesos and two-decimal soles', () => {
    expect(homeToLocal(10, 'USD', RATES, colombia)).toBe(31544)
    expect(homeToLocal(1.25, 'USD', RATES, colombia)).toBe(3943)
    expect(homeToLocal(10, 'USD', RATES, peru)).toBe(34.45)
  })

  it('converts the other home currencies through the dollar quotes', () => {
    expect(homeToLocal(10, 'GBP', RATES, colombia)).toBe(42164)
    expect(homeToLocal(10, 'GBP', RATES, peru)).toBe(46.05)
    expect(homeToLocal(10, 'EUR', RATES, colombia)).toBe(35345)
  })

  it('rounds with the country’s minor units', () => {
    expect(homeToLocal(1, 'GBP', RATES, yen)).toBe(210.618)
  })

  it('throws when the rate snapshot has no quote for the currency', () => {
    expect(() => homeToLocal(1, 'USD', RATES, { ...yen, currency: 'KRW' })).toThrow('No USD quote for KRW')
  })
})

describe('localToHome', () => {
  it('converts pesos and soles back into the selected home currency', () => {
    expect(localToHome(31544, colombia, RATES, 'USD')).toBe(10)
    expect(localToHome(42164, colombia, RATES, 'GBP')).toBe(10)
    expect(localToHome(34.45, peru, RATES, 'USD')).toBe(10)
  })

  it('rounds the home amount to two decimal places', () => {
    expect(localToHome(157.57, yen, RATES, 'USD')).toBe(1)
  })
})

describe('parseAmount', () => {
  it('accepts commas and spaces', () => {
    expect(parseAmount('1,250.50')).toBe(1250.5)
    expect(parseAmount('12 000')).toBe(12000)
  })

  it('returns null for empty or invalid input', () => {
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
  })
})

describe('formatting', () => {
  it('formats GBP with two decimals and a pound sign', () => {
    expect(formatGbp(10)).toBe('£10.00')
    expect(formatGbp(1250.5)).toBe('£1,250.50')
  })

  it('formats COP without decimals and PEN with two', () => {
    expect(formatLocal(41728, colombia)).toBe('COP 41,728')
    expect(formatLocal(45.53, peru)).toBe('S/ 45.53')
  })

  it('formats a range from the country’s symbol and minor units', () => {
    expect(formatLocal(1.2, yen)).toBe('¥ 1.200')
    expect(formatRange(1.2, 2.5, yen)).toBe('¥ 1.200 to 2.500')
  })
})

describe('usdToHome', () => {
  it('translates a partner’s dollar price to the home currency at the rate', () => {
    expect(usdToHome(29, RATES, 'GBP')).toBe(21.7)
    expect(usdToHome(4.5, RATES, 'GBP')).toBe(3.37)
    expect(usdToHome(29, RATES, 'EUR')).toBe(25.88)
  })

  it('keeps a dollar price exact for a dollar traveller', () => {
    expect(usdToHome(4.5, RATES, 'USD')).toBe(4.5)
  })
})
