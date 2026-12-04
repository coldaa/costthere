export type UsdRates = { date: string; rates: Record<string, number> }

export const USD_RATE_URL: string
export const USD_RATES_ELEMENT_ID: string

export function usdRatesFromFrankfurter(payload: unknown, currencies: readonly string[]): UsdRates
export function fetchUsdRates(
  currencies: readonly string[],
  options?: { fetchFn?: typeof fetch; timeoutMs?: number },
): Promise<UsdRates>
export function usdRatesScript(usdRates: UsdRates): string
