import { FALLBACK_RATES } from './fallback-rates'

// The reference rates as units of each currency per dollar, the shape the
// site rank and the country hub's dollar figures use. The build reads the same
// file (scripts/render-guides.mjs, loadReferenceRates), so both agree.
export const REFERENCE_RATES: Record<string, number> = {
  USD: 1,
  ...Object.fromEntries(
    Object.entries(FALLBACK_RATES)
      .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
      .map(([code, rate]) => [code.toUpperCase(), rate]),
  ),
}

export const REFERENCE_RATE_DATE = FALLBACK_RATES.date
