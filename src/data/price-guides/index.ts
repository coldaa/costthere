import type { DestinationId } from '../../features/trip/itinerary'
import type { PriceGuide, PriceItem, PriceSource } from './types'

export { CITY_ITEM_IDS, TREK_ITEM_IDS } from './types'
export type { PriceGuide, PriceItem, PriceSource } from './types'

type PlaceFile = {
  slug: string
  name: string
  kind: 'city' | 'trek'
  reviewDate: string
  items: PriceItem[]
  sources: PriceSource[]
}

const placeModules = import.meta.glob('../../../data/catalogue/places/*/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, PlaceFile>

const GUIDES = new Map<string, PriceGuide>()

for (const place of Object.values(placeModules)) {
  if (GUIDES.has(place.slug)) {
    throw new Error(`Duplicate price guide slug ${place.slug}`)
  }
  GUIDES.set(place.slug, {
    destinationId: place.slug,
    reviewDate: place.reviewDate,
    items: place.items,
    sources: place.sources,
  })
}

export function getGuide(destinationId: DestinationId): PriceGuide {
  const guide = GUIDES.get(destinationId)
  if (!guide) {
    throw new Error(`Missing price guide for ${destinationId}`)
  }
  return guide
}
