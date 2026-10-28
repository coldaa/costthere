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

export type PriceBand = {
  name: 'budget' | 'mid-range' | 'luxury'
  low: number
  high: number
  buys: string
}

type PriceItemBase = {
  id: string
  label: string
}

export type RangedPriceItem = PriceItemBase & {
  low: number
  high: number
  context: string
}

export type BandedPriceItem = PriceItemBase & {
  bands: PriceBand[]
}

export type PriceItem = RangedPriceItem | BandedPriceItem

export type PriceGroup = {
  heading: string
  items: string[]
}

export type PriceSource = {
  title: string
  url: string
}

export type PriceGuide = {
  destinationId: string
  reviewDate: string
  items: PriceItem[]
  sources: PriceSource[]
  answer?: string
  groups?: PriceGroup[]
}
