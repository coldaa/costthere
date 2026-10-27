import type { Country, DestinationId } from '../../features/trip/itinerary'
import type { LocalCurrency } from '../../features/converter/conversion'
import type { PriceGuide, PriceItem, PriceSource } from './types'

export { CITY_ITEM_IDS, TREK_ITEM_IDS } from './types'
export type { PriceGuide, PriceItem, PriceSource } from './types'

const AVERAGE_ITEM_IDS = ['coffee', 'lunch', 'beer', 'dinner'] as const

type PlaceFile = {
  slug: string
  name: string
  kind: 'city' | 'trek'
  reviewDate: string
  items: PriceItem[]
  sources: PriceSource[]
}

export type CountryAverage = {
  id: (typeof AVERAGE_ITEM_IDS)[number]
  label: string
  low: number
  high: number
}

const placeModules = import.meta.glob('../../../data/catalogue/places/*/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, PlaceFile>

const GUIDES = new Map<string, PriceGuide>()
const PLACES: Array<PlaceFile & { countrySlug: Country }> = []

for (const [modulePath, place] of Object.entries(placeModules)) {
  const countrySlug = modulePath.split('/').at(-2)
  if (countrySlug !== 'colombia' && countrySlug !== 'peru') {
    throw new Error(`Unknown country in ${modulePath}`)
  }
  if (GUIDES.has(place.slug)) {
    throw new Error(`Duplicate price guide slug ${place.slug}`)
  }
  GUIDES.set(place.slug, {
    destinationId: place.slug,
    reviewDate: place.reviewDate,
    items: place.items,
    sources: place.sources,
  })
  PLACES.push({ ...place, countrySlug })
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

export function getGuide(destinationId: DestinationId): PriceGuide {
  const guide = GUIDES.get(destinationId)
  if (!guide) {
    throw new Error(`Missing price guide for ${destinationId}`)
  }
  return guide
}

export function countryAverages(country: Country): CountryAverage[] {
  const cities = PLACES.filter((place) => place.countrySlug === country && place.kind === 'city')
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
      low: averageAmount(
        present.map((item) => item.low),
        currency,
      ),
      high: averageAmount(
        present.map((item) => item.high),
        currency,
      ),
    }
  })
}

function averageAmount(values: number[], currency: LocalCurrency): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return currency === 'COP' ? Math.round(mean) : Math.round(mean * 100) / 100
}
