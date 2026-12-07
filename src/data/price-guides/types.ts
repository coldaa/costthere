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

/** Where one price was quoted from and how it was checked (ADR 0010). */
export type PriceProvenance = {
  /** The page the price was quoted from. */
  source?: PriceSource
  /** ISO date the quoted line was last re-fetched. */
  checked?: string
  /** verified: the checker re-fetched the quote and nothing conflicted. hand-checked: a person merged it over a flag. */
  check?: 'verified' | 'hand-checked'
  /** False when the run skipped the search-price conflict check. */
  searchChecked?: boolean
}

/** One restaurant's price inside a band, quoted from its own page (ADR 0013). */
export type BandPoint = {
  source: PriceSource
  low: number
  high: number
  checked: string
  check: 'verified' | 'hand-checked'
}

/**
 * A band may carry its own provenance when it was quoted from its own page
 * (ADR 0012), or points when it spans several restaurants (ADR 0013): then it
 * runs from its lowest point to its highest and has no source of its own.
 */
export type PriceBand = PriceProvenance & {
  name: 'budget' | 'mid-range' | 'luxury'
  low: number
  high: number
  buys: string
  points?: BandPoint[]
}

type PriceItemBase = PriceProvenance & {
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
