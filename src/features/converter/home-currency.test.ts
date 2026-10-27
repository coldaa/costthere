import { describe, expect, it } from 'vitest'
import { homeCurrencyFromLocale, homeCurrencyName, readHomeCurrency, writeHomeCurrency } from './home-currency'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value
    },
  }
}

describe('homeCurrencyFromLocale', () => {
  it('uses US dollars for en-US, bare English, and locales outside the shortlist', () => {
    expect(homeCurrencyFromLocale('en-US')).toBe('USD')
    expect(homeCurrencyFromLocale('en')).toBe('USD')
    expect(homeCurrencyFromLocale('es-MX')).toBe('USD')
  })

  it('uses pounds, euros, Canadian dollars, or Australian dollars when the locale says so', () => {
    expect(homeCurrencyFromLocale('en-GB')).toBe('GBP')
    expect(homeCurrencyFromLocale('fr')).toBe('EUR')
    expect(homeCurrencyFromLocale('fr-FR')).toBe('EUR')
    expect(homeCurrencyFromLocale('de-DE')).toBe('EUR')
    expect(homeCurrencyFromLocale('en-CA')).toBe('CAD')
    expect(homeCurrencyFromLocale('fr-CA')).toBe('CAD')
    expect(homeCurrencyFromLocale('en-AU')).toBe('AUD')
  })
})

describe('homeCurrencyName', () => {
  it('names the five home currencies the way the landing page says them', () => {
    expect(homeCurrencyName('USD')).toBe('dollars')
    expect(homeCurrencyName('GBP')).toBe('pounds')
    expect(homeCurrencyName('EUR')).toBe('euros')
    expect(homeCurrencyName('CAD')).toBe('Canadian dollars')
    expect(homeCurrencyName('AUD')).toBe('Australian dollars')
  })
})

describe('readHomeCurrency', () => {
  it('keeps a saved choice ahead of the browser locale', () => {
    const storage = memoryStorage()
    writeHomeCurrency(storage, 'GBP')
    expect(readHomeCurrency(storage, 'en-US')).toBe('GBP')
  })

  it('ignores a saved value that is not one of the five home currencies', () => {
    const storage = memoryStorage({ 'trip-money-home-currency': 'COP' })
    expect(readHomeCurrency(storage, 'en-GB')).toBe('GBP')
  })
})
