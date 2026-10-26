import type { DestinationId } from '../../features/trip/itinerary'

export const CITY_ITEM_IDS = [
  'coffee',
  'lunch',
  'beer',
  'water',
  'taxi',
  'transit',
  'dinner',
] as const

export const TREK_ITEM_IDS = ['meal', 'water', 'snack', 'tip', 'extra'] as const

export type PriceItem = {
  id: string
  label: string
  low: number
  high: number
  context: string
}

export type PriceSource = {
  title: string
  url: string
}

export type PriceGuide = {
  destinationId: DestinationId
  reviewDate: '2026-09'
  items: PriceItem[]
  sources: PriceSource[]
}
