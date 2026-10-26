import type { DestinationId } from '../../features/trip/itinerary'
import { COLOMBIA_GUIDES } from './colombia'
import { PERU_GUIDES } from './peru'
import type { PriceGuide } from './types'

export { CITY_ITEM_IDS, TREK_ITEM_IDS } from './types'
export type { PriceGuide, PriceItem, PriceSource } from './types'

const GUIDES: Record<DestinationId, PriceGuide> = Object.fromEntries(
  [...COLOMBIA_GUIDES, ...PERU_GUIDES].map((guide) => [guide.destinationId, guide]),
) as Record<DestinationId, PriceGuide>

export function getGuide(destinationId: DestinationId): PriceGuide {
  const guide = GUIDES[destinationId]
  if (!guide) {
    throw new Error(`Missing price guide for ${destinationId}`)
  }
  return guide
}
