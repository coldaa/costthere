// Comparisons calculated from the catalogue: midpoints, country averages and the
// site rank. Pure, so the build and the country hub in the browser share it.

// The everyday items a city is compared on.
export const COMPARE_ITEM_IDS = ['coffee', 'lunch', 'beer', 'dinner']

// The low and high a comparison uses: the mid-range band where the item has bands.
export function pricedSpan(item) {
  if (item.bands) {
    const mid = item.bands.find((band) => band.name === 'mid-range')
    if (!mid) throw new Error(`Missing mid-range on ${item.id}`)
    return mid
  }
  return item
}

export function midpoint(item) {
  const span = pricedSpan(item)
  return (span.low + span.high) / 2
}

export function compareItem(place, id) {
  return (place.items ?? []).find((entry) => entry.id === id) ?? null
}

export function roundTo(value, decimals) {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

// Three significant figures above 100: 1,448 becomes 1,450 and 25,437 becomes 25,400.
export function roundForDisplay(value) {
  if (value < 100) return Math.round(value)
  const step = 10 ** (Math.floor(Math.log10(value)) - 2)
  return Math.round(value / step) * step
}

export function geometricMean(values) {
  return Math.exp(values.reduce((sum, value) => sum + Math.log(value), 0) / values.length)
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

export function isSkiResort(place) {
  return (place.items ?? []).some((item) => item.id === 'ski-pass')
}

// The amount in dollars at the reference rate: rates are units of each currency per dollar.
export function toUsd(amount, currency, rates) {
  const rate = rates[currency]
  if (!rate) throw new Error(`No reference rate for ${currency}`)
  return amount / rate
}

function itemMidpointUsd(city, id, countries, rates) {
  const item = compareItem(city, id)
  if (!item) return null
  return toUsd(midpoint(item), countries.get(city.countrySlug)?.currency, rates)
}

/**
 * Ranks every city on the site by everyday spend. Each compared item is priced in
 * dollars at the reference rate and divided by the site median for that item; a
 * city's index is the geometric mean of those ratios, so a guide that leaves out
 * an item is still compared on the items it prices.
 */
export function siteExpenseIndex(catalogue, rates) {
  const countries = new Map(catalogue.countries.map((country) => [country.slug, country]))
  const cities = catalogue.places.filter((place) => place.kind === 'city')
  const medians = new Map(
    COMPARE_ITEM_IDS.map((id) => {
      const values = cities.map((city) => itemMidpointUsd(city, id, countries, rates)).filter((value) => value != null)
      return [id, median(values)]
    }),
  )
  return cities
    .map((city) => {
      const ids = COMPARE_ITEM_IDS.filter((id) => compareItem(city, id))
      if (ids.length < 2) return null
      const logs = ids.map((id) => Math.log(itemMidpointUsd(city, id, countries, rates) / medians.get(id)))
      return { city, ids, index: Math.exp(logs.reduce((sum, value) => sum + value, 0) / logs.length) }
    })
    .filter(Boolean)
    .sort((a, b) => b.index - a.index)
    .map((entry, position) => ({ ...entry, rank: position + 1 }))
}

// The mean of the city midpoints for each compared item, in local currency.
export function countryAverages(cities) {
  return COMPARE_ITEM_IDS.flatMap((id) => {
    const amounts = cities.flatMap((city) => {
      const item = compareItem(city, id)
      return item ? [midpoint(item)] : []
    })
    if (amounts.length === 0) return []
    return [{ id, amount: amounts.reduce((sum, value) => sum + value, 0) / amounts.length }]
  })
}
