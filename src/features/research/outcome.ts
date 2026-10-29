import committedCheckerPrompt from '../../../research/checker-prompt.md?raw'
import type { PriceItem, PriceSource } from '../../data/price-guides/types'

export type DraftedPlace = {
  slug: string
  name: string
  kind: 'city' | 'trek'
  reviewDate: string
  items: PriceItem[]
  sources: PriceSource[]
  answer?: string
  groups?: { heading: string; items: string[] }[]
}

export type ReFetchedQuote = {
  itemId: string
  sourceTitle: string
  sourceUrl: string
  quotedLine: string
  refetched: boolean
}

export type ItemSearchPrices = {
  itemId: string
  featuredSnippet: number | 'no price'
  aiOverview: number | 'no price'
}

export type FlaggedPrice = {
  itemId: string
  label: string
  low: number
  high: number
  quotedLine: string
  sourceTitle: string
  sourceUrl: string
  conflictingPrices: number[]
  quotedLineRefetched: boolean
}

export type ResearchOutcome = {
  catalogue: DraftedPlace
  flaggedPrices: FlaggedPrice[]
  description: string
  log: string
}

export function researchOutcome(input: {
  place: DraftedPlace
  quotes: ReFetchedQuote[]
  searchPrices: ItemSearchPrices[]
  prompt?: string
}): ResearchOutcome {
  const flaggedPrices: FlaggedPrice[] = []
  const described: string[] = []
  const logged: string[] = []
  const conflictMultiple = readConflictMultiple(input.prompt ?? committedCheckerPrompt)

  for (const item of input.place.items) {
    const quote = quoteFor(input.quotes, item.id)
    const search = searchFor(input.searchPrices, item.id)
    const span = draftedSpan(item)
    const stated = statedPrices(search)
    const conflictingPrices = stated
      .filter((entry) => isConflict(entry.price, span.low, span.high, conflictMultiple))
      .map((entry) => entry.price)
    const record = itemRecord(item.label, span.low, span.high, quote)

    if (!quote.refetched || conflictingPrices.length > 0) {
      flaggedPrices.push({
        itemId: item.id,
        label: item.label,
        low: span.low,
        high: span.high,
        quotedLine: quote.quotedLine,
        sourceTitle: quote.sourceTitle,
        sourceUrl: quote.sourceUrl,
        conflictingPrices,
        quotedLineRefetched: quote.refetched,
      })
    }

    const disagreements = stated.filter((entry) =>
      isSmallerDisagreement(entry.price, span.low, span.high, conflictMultiple),
    )
    described.push(itemDescription(record, conflictingPrices, quote.refetched))
    logged.push(itemLog(record, disagreements, conflictingPrices, quote.refetched))
  }

  const accepted = input.place.items.length - flaggedPrices.length
  return {
    catalogue: cataloguePlace(input.place),
    flaggedPrices,
    description: described.join('\n\n'),
    log: [`Accepted ${accepted} of ${input.place.items.length}.`, ...logged].join('\n\n'),
  }
}

function quoteFor(quotes: ReFetchedQuote[], itemId: string): ReFetchedQuote {
  const quote = quotes.find((candidate) => candidate.itemId === itemId)
  if (!quote) throw new Error(`Missing quoted line for ${itemId}`)
  return quote
}

function searchFor(searchPrices: ItemSearchPrices[], itemId: string): ItemSearchPrices {
  const search = searchPrices.find((candidate) => candidate.itemId === itemId)
  if (!search) throw new Error(`Missing search prices for ${itemId}`)
  return search
}

function statedPrices(search: ItemSearchPrices): StatedPrice[] {
  const stated: StatedPrice[] = []
  if (typeof search.featuredSnippet === 'number') {
    stated.push({ from: 'featured snippet', price: search.featuredSnippet })
  }
  if (typeof search.aiOverview === 'number') {
    stated.push({ from: 'AI overview', price: search.aiOverview })
  }
  return stated
}

function readConflictMultiple(prompt: string): number {
  const labels = [...prompt.matchAll(/^Conflict multiple:[ \t]*(\d+(?:\.\d+)?)[ \t]*$/gm)]
  if (labels.length !== 1) {
    throw new Error('The checker prompt must state the conflict multiple once')
  }
  return Number(labels[0][1])
}

function isConflict(price: number, low: number, high: number, multiple: number): boolean {
  return price > high * multiple || price * multiple < low
}

function isSmallerDisagreement(price: number, low: number, high: number, multiple: number): boolean {
  if (isConflict(price, low, high, multiple)) return false
  return price > high || price < low
}

type StatedPrice = {
  from: 'featured snippet' | 'AI overview'
  price: number
}

function draftedSpan(item: PriceItem): { low: number; high: number } {
  if ('bands' in item) {
    return {
      low: Math.min(...item.bands.map((band) => band.low)),
      high: Math.max(...item.bands.map((band) => band.high)),
    }
  }
  return { low: item.low, high: item.high }
}

function itemRecord(label: string, low: number, high: number, quote: ReFetchedQuote): string[] {
  return [
    label,
    `Range: ${low} to ${high}`,
    `Source: ${quote.sourceTitle}`,
    quote.sourceUrl,
    `Quoted line: ${quote.quotedLine}`,
  ]
}

function itemDescription(record: string[], conflictingPrices: number[], refetched: boolean): string {
  const lines = [...record]
  if (!refetched) {
    lines.push('Flagged for review. The quoted line was not re-fetched.')
  }
  if (conflictingPrices.length > 0) {
    lines.push(`Flagged for review. Conflicting price: ${conflictingPrices.join(', ')}.`)
  }
  return lines.join('\n')
}

function itemLog(
  record: string[],
  disagreements: StatedPrice[],
  conflictingPrices: number[],
  refetched: boolean,
): string {
  const lines = [...record]
  if (!refetched) {
    lines.push('Flagged price: the quoted line was not re-fetched.')
  }
  if (conflictingPrices.length > 0) {
    lines.push(`Flagged price: conflicting price ${conflictingPrices.join(', ')}.`)
  }
  for (const entry of disagreements) {
    lines.push(`Smaller disagreement: ${entry.from} states ${entry.price}. The scraped range still stands.`)
  }
  return lines.join('\n')
}

function cataloguePlace(place: DraftedPlace): DraftedPlace {
  return {
    slug: place.slug,
    name: place.name,
    kind: place.kind,
    reviewDate: place.reviewDate,
    items: place.items.map(catalogueItem),
    sources: place.sources.map((source) => ({ title: source.title, url: source.url })),
    ...(place.answer ? { answer: place.answer } : {}),
    ...(place.groups
      ? { groups: place.groups.map((group) => ({ heading: group.heading, items: [...group.items] })) }
      : {}),
  }
}

function catalogueItem(item: PriceItem): PriceItem {
  if ('bands' in item) {
    return {
      id: item.id,
      label: item.label,
      bands: item.bands.map((band) => ({
        name: band.name,
        low: band.low,
        high: band.high,
        buys: band.buys,
      })),
    }
  }

  return {
    id: item.id,
    label: item.label,
    low: item.low,
    high: item.high,
    context: item.context,
  }
}
