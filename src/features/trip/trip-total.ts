import { country, placeBySlug, type CatalogueCountry } from '../../data/catalogue'
import { getGuide } from '../../data/price-guides'
import { localToHome } from '../converter/conversion'
import type { HomeCurrency } from '../converter/home-currency'
import { priceDay, type SpendLine } from '../place/daily-spend'
import type { RateSnapshot } from '../rates/fallback-rates'
import { nightsBetween, type Trip } from './trip'

export type NotCountedReason = 'other' | 'no-nights' | 'no-spend'

export type CountedStop = {
  slug: string
  name: string
  nights: number
  dayLow: number
  dayHigh: number
  low: number
  high: number
}

export type CountrySubtotal = { country: CatalogueCountry; stops: CountedStop[]; low: number; high: number }

export type NotCounted = { name: string; reason: NotCountedReason; href: string | null }

export type TripTotal = {
  /** In order of first appearance on the trip. */
  countries: CountrySubtotal[]
  notCounted: NotCounted[]
  /** Null when no stop counted or there is no rate snapshot. */
  home: { low: number; high: number } | null
}

// The trip total: each dated catalogue stop's daily spend times its nights,
// summed per country in local currency, then in home currency (ADR 0009).
export function tripTotal(
  trip: Trip,
  spendFor: (slug: string) => SpendLine[],
  rates: RateSnapshot | null,
  home: HomeCurrency,
): TripTotal {
  const countries: CountrySubtotal[] = []
  const notCounted: NotCounted[] = []

  for (const stop of trip.stops) {
    if (stop.kind === 'other') {
      notCounted.push({ name: stop.name, reason: 'other', href: null })
      continue
    }
    const place = placeBySlug(stop.slug)
    const placeCountry = place ? country(place.country) : null
    if (!place || !placeCountry) continue
    const href = `/${place.country}/${place.id}`
    const nights = nightsBetween(stop.start, stop.end)
    if (nights <= 0) {
      notCounted.push({ name: place.name, reason: 'no-nights', href })
      continue
    }
    const day = priceDay(spendFor(place.id), getGuide(place.id).items)
    if (day.lines.length === 0) {
      notCounted.push({ name: place.name, reason: 'no-spend', href })
      continue
    }
    const counted: CountedStop = {
      slug: place.id,
      name: place.name,
      nights,
      dayLow: day.low,
      dayHigh: day.high,
      low: day.low * nights,
      high: day.high * nights,
    }
    let subtotal = countries.find((existing) => existing.country.slug === placeCountry.slug)
    if (!subtotal) {
      subtotal = { country: placeCountry, stops: [], low: 0, high: 0 }
      countries.push(subtotal)
    }
    subtotal.stops.push(counted)
    subtotal.low += counted.low
    subtotal.high += counted.high
  }

  // A country sits where the trip first reaches it, even when that stop is not counted.
  const order = trip.stops.flatMap((stop) => (stop.kind === 'catalogue' ? [placeBySlug(stop.slug)?.country] : []))
  countries.sort((a, b) => order.indexOf(a.country.slug) - order.indexOf(b.country.slug))

  return { countries, notCounted, home: homeTotal(countries, rates, home) }
}

function homeTotal(
  countries: CountrySubtotal[],
  rates: RateSnapshot | null,
  home: HomeCurrency,
): TripTotal['home'] {
  if (!rates || countries.length === 0) return null
  return countries.reduce(
    (sum, subtotal) => ({
      low: sum.low + localToHome(subtotal.low, subtotal.country, rates, home),
      high: sum.high + localToHome(subtotal.high, subtotal.country, rates, home),
    }),
    { low: 0, high: 0 },
  )
}
