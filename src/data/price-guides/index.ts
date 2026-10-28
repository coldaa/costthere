import { country, publishedPlaces } from '../catalogue'
import type { PriceGuide, PriceItem } from './types'

export { CITY_ITEM_IDS, TREK_ITEM_IDS } from './types'
export type { PriceGuide, PriceItem, PriceSource } from './types'

const AVERAGE_ITEM_IDS = ['coffee', 'lunch', 'beer', 'dinner'] as const

export type CountryAverage = {
  id: (typeof AVERAGE_ITEM_IDS)[number]
  label: string
  amount: number
}

const GUIDES = new Map<string, PriceGuide>()
const PLACES = publishedPlaces()

for (const place of PLACES) {
  GUIDES.set(place.slug, {
    destinationId: place.slug,
    reviewDate: place.reviewDate,
    items: place.items,
    sources: place.sources,
    answer: place.answer,
    groups: place.groups,
  })
}

function pricedSpan(item: PriceItem): { low: number; high: number } {
  if ('bands' in item) {
    const mid = item.bands.find((band) => band.name === 'mid-range')
    if (!mid) throw new Error(`Missing mid-range on ${item.id}`)
    return mid
  }
  return item
}

export function dayTotal(
  items: PriceItem[],
  lines: Array<{ id: string; quantity: number; label?: string }>,
) {
  const rows = lines.map((line) => {
    const item = items.find((entry) => entry.id === line.id)
    if (!item) throw new Error(`Missing ${line.id}`)
    const span = pricedSpan(item)
    return {
      id: line.id,
      label: line.label ?? item.label,
      low: span.low * line.quantity,
      high: span.high * line.quantity,
    }
  })

  return {
    rows,
    low: rows.reduce((sum, row) => sum + row.low, 0),
    high: rows.reduce((sum, row) => sum + row.high, 0),
  }
}

export function getGuide(destinationId: string): PriceGuide {
  const guide = GUIDES.get(destinationId)
  if (!guide) {
    throw new Error(`Missing price guide for ${destinationId}`)
  }
  return guide
}

export function countryAverages(slug: string): CountryAverage[] {
  const published = country(slug)
  if (!published) throw new Error(`Unknown country ${slug}`)
  const cities = PLACES.filter((place) => place.country === slug && place.kind === 'city')

  return AVERAGE_ITEM_IDS.map((id) => {
    const items = cities.map((place) => place.items.find((item) => item.id === id))
    if (items.some((item) => item == null)) {
      throw new Error(`Missing ${id} in ${slug} city guides`)
    }
    const present = items.filter((item): item is PriceItem => item != null)

    return {
      id,
      label: present[0].label,
      amount: averageAmount(
        present.map((item) => {
          const span = pricedSpan(item)
          return (span.low + span.high) / 2
        }),
        published.minorUnits,
      ),
    }
  })
}

function averageAmount(values: number[], minorUnits: number): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return roundTo(mean, minorUnits)
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}
