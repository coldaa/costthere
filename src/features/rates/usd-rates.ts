import { USD_RATES_ELEMENT_ID, type UsdRates } from '../../../scripts/usd-rates.mjs'
import type { RateSnapshot } from './fallback-rates'

export type { UsdRates }

// A rate snapshot as units of each currency per dollar, the shape the site rank
// and the country hub's dollar figures use.
export function snapshotUsdRates(snapshot: RateSnapshot): UsdRates {
  const rates: Record<string, number> = { USD: 1 }
  for (const [code, rate] of Object.entries(snapshot)) {
    if (typeof rate === 'number') rates[code.toUpperCase()] = rate
  }
  return { date: snapshot.date, rates }
}

// The rates a country hub was built with, from the JSON script in its head.
export function readBuildUsdRates(doc: Document = document): UsdRates | null {
  const text = doc.getElementById(USD_RATES_ELEMENT_ID)?.textContent
  if (!text) return null
  try {
    const parsed = JSON.parse(text) as Partial<UsdRates>
    if (typeof parsed.date !== 'string' || !parsed.rates || typeof parsed.rates !== 'object') return null
    const valid = Object.values(parsed.rates).every((rate) => typeof rate === 'number' && rate > 0)
    return valid ? { date: parsed.date, rates: parsed.rates } : null
  } catch {
    return null
  }
}

// The rates for the latest day; the first wins a tie.
export function newestUsdRates(first: UsdRates, ...others: (UsdRates | null)[]): UsdRates {
  return others.reduce<UsdRates>((best, next) => (next && next.date > best.date ? next : best), first)
}
