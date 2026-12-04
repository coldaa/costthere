import { describe, expect, it, vi } from 'vitest'
import { fetchUsdRates, usdRatesFromFrankfurter, usdRatesScript } from './usd-rates.mjs'

const payload = [
  { date: '2026-12-04', base: 'USD', quote: 'COP', rate: 3901.5 },
  { date: '2026-12-04', base: 'USD', quote: 'JPY', rate: 150.2 },
  { date: '2026-12-04', base: 'USD', quote: 'PEN', rate: 3.71 },
]

describe('the day’s dollar rates', () => {
  it('reads units per dollar and the day they are for', () => {
    expect(usdRatesFromFrankfurter(payload, ['COP', 'JPY', 'USD'])).toEqual({
      date: '2026-12-04',
      rates: { USD: 1, COP: 3901.5, JPY: 150.2 },
    })
  })

  it('refuses a response missing a currency the catalogue prices in', () => {
    expect(() => usdRatesFromFrankfurter(payload, ['COP', 'VND'])).toThrow('no VND')
    expect(() => usdRatesFromFrankfurter({ rates: {} }, ['COP'])).toThrow('not a list')
  })

  it('asks for the catalogue currencies only', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(payload)))
    const rates = await fetchUsdRates(['COP', 'PEN', 'JPY'], { fetchFn })
    expect(fetchFn.mock.calls[0][0]).toBe('https://api.frankfurter.dev/v2/rates?base=usd&quotes=cop,pen,jpy')
    expect(rates.rates.PEN).toBe(3.71)
  })

  it('fails on an error status rather than printing stale dollars as today’s', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', { status: 503 }))
    await expect(fetchUsdRates(['COP'], { fetchFn })).rejects.toThrow('503')
  })

  it('writes the rates as inert JSON for the page head', () => {
    const script = usdRatesScript({ date: '2026-12-04', rates: { USD: 1, COP: 3901.5 } })
    expect(script).toBe(
      '<script type="application/json" id="usd-rates">{"date":"2026-12-04","rates":{"USD":1,"COP":3901.5}}</script>',
    )
    expect(usdRatesScript({ date: '</script>', rates: {} })).not.toContain('</script></script>')
  })
})
