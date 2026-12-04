import { afterEach, describe, expect, it } from 'vitest'
import { FALLBACK_RATES } from './fallback-rates'
import { newestUsdRates, readBuildUsdRates, snapshotUsdRates } from './usd-rates'

afterEach(() => {
  document.getElementById('usd-rates')?.remove()
})

function headRates(json: string) {
  const script = document.createElement('script')
  script.type = 'application/json'
  script.id = 'usd-rates'
  script.textContent = json
  document.head.append(script)
}

describe('dollar rates in the browser', () => {
  it('turns the converter snapshot into units per dollar', () => {
    const rates = snapshotUsdRates(FALLBACK_RATES)
    expect(rates.date).toBe('2026-10-27')
    expect(rates.rates).toMatchObject({ USD: 1, COP: 3154.42, PEN: 3.4453, JPY: 157.57 })
    expect(rates.rates).not.toHaveProperty('DATE')
  })

  it('reads the rates the page was built with, and ignores a broken script', () => {
    expect(readBuildUsdRates()).toBeNull()
    headRates('{"date":"2026-12-04","rates":{"USD":1,"COP":3901.5}}')
    expect(readBuildUsdRates()).toEqual({ date: '2026-12-04', rates: { USD: 1, COP: 3901.5 } })
    document.getElementById('usd-rates')?.remove()
    headRates('{"date":"2026-12-04","rates":{"COP":"lots"}}')
    expect(readBuildUsdRates()).toBeNull()
  })

  it('prefers the rates for the latest day', () => {
    const live = { date: '2026-12-04', rates: { USD: 1, COP: 3900 } }
    const built = { date: '2026-12-01', rates: { USD: 1, COP: 3800 } }
    expect(newestUsdRates(live, built)).toBe(live)
    expect(newestUsdRates(built, live)).toBe(live)
    expect(newestUsdRates(live, null)).toBe(live)
    expect(newestUsdRates(live, { ...built, date: live.date })).toBe(live)
  })
})
