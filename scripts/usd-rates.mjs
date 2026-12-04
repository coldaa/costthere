// The day's mid-market dollar rates for the build: units of each currency per
// US dollar, dated to the day the rates are for. They come from the API the
// converter uses (src/features/rates/rate-service.ts), so a page built today
// prints the dollars a traveller's converter shows today.

export const USD_RATE_URL = 'https://api.frankfurter.dev/v2/rates?base=usd'

// The id of the JSON script in a country hub's head that carries the rates it
// was built with. src/features/rates/usd-rates.ts reads it.
export const USD_RATES_ELEMENT_ID = 'usd-rates'

export function usdRatesFromFrankfurter(payload, currencies) {
  if (!Array.isArray(payload)) throw new Error('Exchange rate response was not a list')
  const rates = { USD: 1 }
  let date = null
  for (const currency of currencies) {
    if (currency === 'USD') continue
    const row = payload.find((entry) => entry?.quote === currency)
    if (typeof row?.rate !== 'number' || !(row.rate > 0)) throw new Error(`Exchange rate response had no ${currency}`)
    rates[currency] = row.rate
    date ??= row.date
  }
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Exchange rate response had no date')
  return { date, rates }
}

export async function fetchUsdRates(currencies, { fetchFn = fetch, timeoutMs = 8000 } = {}) {
  const quotes = currencies
    .filter((currency) => currency !== 'USD')
    .map((currency) => currency.toLowerCase())
    .join(',')
  const response = await fetchFn(`${USD_RATE_URL}&quotes=${quotes}`, { signal: AbortSignal.timeout(timeoutMs) })
  if (!response.ok) throw new Error(`Rate request failed with ${response.status}`)
  return usdRatesFromFrankfurter(await response.json(), currencies)
}

// JSON for a script element in the page head, safe against a closing tag.
export function usdRatesScript(usdRates) {
  const json = JSON.stringify(usdRates).replaceAll('<', '\\u003c')
  return `<script type="application/json" id="${USD_RATES_ELEMENT_ID}">${json}</script>`
}
