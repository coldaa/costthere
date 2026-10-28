import { publishedPlaces } from '../catalogue'
import type { LocalCurrency } from '../../features/converter/conversion'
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
  })
}

export function dayTotal(
  items: PriceItem[],
  lines: Array<{ id: string; quantity: number; label?: string }>,
) {
  const rows = lines.map((line) => {
    const item = items.find((entry) => entry.id === line.id)
    if (!item) throw new Error(`Missing ${line.id}`)
    return {
      id: line.id,
      label: line.label ?? item.label,
      low: item.low * line.quantity,
      high: item.high * line.quantity,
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

export function countryAverages(country: string): CountryAverage[] {
  const cities = PLACES.filter((place) => place.country === country && place.kind === 'city')
  const currency: LocalCurrency = country === 'colombia' ? 'COP' : 'PEN'

  return AVERAGE_ITEM_IDS.map((id) => {
    const items = cities.map((place) => place.items.find((item) => item.id === id))
    if (items.some((item) => item == null)) {
      throw new Error(`Missing ${id} in ${country} city guides`)
    }
    const present = items.filter((item): item is PriceItem => item != null)

    return {
      id,
      label: present[0].label,
      amount: averageAmount(
        present.map((item) => (item.low + item.high) / 2),
        currency,
      ),
    }
  })
}

function averageAmount(values: number[], currency: LocalCurrency): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return currency === 'COP' ? Math.round(mean) : Math.round(mean * 100) / 100
}
