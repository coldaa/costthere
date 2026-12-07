import committedCheckerPrompt from '../../../research/checker-prompt.md?raw'
import type { PriceBand, PriceItem, PriceSource } from '../../data/price-guides/types'

export type DraftedItem = {
  id: string
  label: string
  low?: number
  high?: number
  context?: string
  bands?: PriceBand[]
}

export type DraftedPlace = {
  slug: string
  name: string
  kind: 'city' | 'trek'
  reviewDate: string
  items: DraftedItem[]
  sources: PriceSource[]
  answer?: string
  brief?: string
  groups?: { heading: string; items: string[] }[]
}

export type BriefClaim = {
  text: string
  quotedLine?: string
}

export type ReFetchedQuote = {
  itemId: string
  /** Set when this quote prices one band of the item from that band's own page (ADR 0012). */
  band?: PriceBand['name']
  /** One restaurant's own price, when a band is set from several (ADR 0013). */
  low?: number
  high?: number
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
  currentAnswer?: string
  comparison?: string[]
  brief?: BriefClaim[]
  currentItems?: PriceItem[]
  /** ISO date of this run. Written onto each item as the day its quote was re-fetched. */
  checkedOn?: string
  /** False when the run skipped the search-price conflict check. */
  searchChecked?: boolean
}): ResearchOutcome {
  const flaggedPrices: FlaggedPrice[] = []
  const described: string[] = []
  const logged: string[] = []
  const conflictMultiple = readConflictMultiple(input.prompt ?? committedCheckerPrompt)

  for (const item of input.place.items) {
    const quotes = quotesFor(input.quotes, item)
    const refetched = quotes.every((quote) => quote.refetched)
    const shown = quotes.find((quote) => !quote.refetched) ?? quotes[0]
    const search = searchFor(input.searchPrices, item.id)
    const span = draftedSpan(item)
    const stated = statedPrices(search)
    const conflictingPrices = stated
      .filter((entry) => isConflict(entry.price, span.low, span.high, conflictMultiple))
      .map((entry) => entry.price)
    const record = itemRecord(item.label, span.low, span.high, quotes)

    if (!refetched || conflictingPrices.length > 0) {
      flaggedPrices.push({
        itemId: item.id,
        label: item.label,
        low: span.low,
        high: span.high,
        quotedLine: shown.quotedLine,
        sourceTitle: shown.sourceTitle,
        sourceUrl: shown.sourceUrl,
        conflictingPrices,
        quotedLineRefetched: refetched,
      })
    }

    const disagreements = stated.filter((entry) =>
      isSmallerDisagreement(entry.price, span.low, span.high, conflictMultiple),
    )
    const missed = notRefetched(quotes)
    described.push(itemDescription(record, conflictingPrices, missed))
    const bandReason = illegalBandReason(item)
    if (bandReason) described.push(`Flagged for review. ${item.id} ${bandReason}.`)
    logged.push(itemLog(record, disagreements, conflictingPrices, missed))
  }

  const accepted = input.place.items.filter(
    (item) => !illegalBandReason(item) && !flaggedPrices.some((price) => price.itemId === item.id),
  ).length
  const answerFlag = failingAnswerFlag(input.place, input.comparison ?? [])
  if (answerFlag) described.push(answerFlag)
  const answer = answerFlag ? input.currentAnswer : input.place.answer
  const brief = sourcedBrief(input.brief)
  described.push(...brief.notes)
  return {
    catalogue: cataloguePlace(
      input.place,
      answer,
      brief.text,
      catalogueItems(input.place.items, input.currentItems).map((item) =>
        withProvenance(item, input, flaggedPrices),
      ),
    ),
    flaggedPrices,
    description: described.join('\n\n'),
    log: [`Accepted ${accepted} of ${input.place.items.length}.`, ...logged].join('\n\n'),
  }
}

// A drafted item carries the quote it was checked against. An item kept from
// the current catalogue (an illegal band) keeps its own provenance.
function withProvenance(
  item: PriceItem,
  input: { place: DraftedPlace; quotes: ReFetchedQuote[]; checkedOn?: string; searchChecked?: boolean },
  flaggedPrices: FlaggedPrice[],
): PriceItem {
  const drafted = input.place.items.find((candidate) => candidate.id === item.id)
  const quote = input.quotes.find((candidate) => candidate.itemId === item.id)
  if (!drafted || illegalBandReason(drafted) || !quote || !input.checkedOn) return item
  const checkedOn = input.checkedOn
  const flagged = flaggedPrices.some((price) => price.itemId === item.id)
  const provenance = (from: ReFetchedQuote) => ({
    source: { title: from.sourceTitle, url: from.sourceUrl },
    checked: input.checkedOn,
    check: flagged ? ('hand-checked' as const) : ('verified' as const),
    searchChecked: input.searchChecked ?? true,
  })
  if ('bands' in item && hasBandQuotes(input.quotes, item.id)) {
    return {
      ...item,
      bands: item.bands.map((band) => {
        const own = input.quotes.filter((candidate) => candidate.itemId === item.id && candidate.band === band.name)
        if (own.length === 0 || own.some((quote) => !quote.refetched)) return band
        if (own.length === 1) return { ...band, ...provenance(own[0]) }
        return {
          ...band,
          points: own.map((quote) => {
            const { source, check } = provenance(quote)
            return { source, low: quote.low ?? band.low, high: quote.high ?? band.high, checked: checkedOn, check }
          }),
        }
      }),
    }
  }
  if (!quote.refetched) return item
  return { ...item, ...provenance(quote) }
}

function hasBandQuotes(quotes: ReFetchedQuote[], itemId: string): boolean {
  return quotes.some((quote) => quote.itemId === itemId && quote.band)
}

// An item is quoted once, or, when its bands come from different pages, once
// per band. A draft that quotes some bands must quote them all.
function quotesFor(quotes: ReFetchedQuote[], item: DraftedItem): ReFetchedQuote[] {
  if (item.bands && hasBandQuotes(quotes, item.id)) {
    return item.bands.flatMap((band) => {
      const own = quotes.filter((candidate) => candidate.itemId === item.id && candidate.band === band.name)
      if (own.length === 0) throw new Error(`Missing quoted line for ${item.id} ${band.name}`)
      return own
    })
  }
  const quote = quotes.find((candidate) => candidate.itemId === item.id)
  if (!quote) throw new Error(`Missing quoted line for ${item.id}`)
  return [quote]
}

// The quotes that were not re-fetched, named by band when the band has its own page.
function notRefetched(quotes: ReFetchedQuote[]): string[] {
  return quotes.filter((quote) => !quote.refetched).map((quote) => (quote.band ? `${quote.band} quoted line` : 'quoted line'))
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

function draftedSpan(item: DraftedItem): { low: number; high: number } {
  if (item.bands && item.bands.length > 0) {
    return {
      low: Math.min(...item.bands.map((band) => band.low)),
      high: Math.max(...item.bands.map((band) => band.high)),
    }
  }
  return { low: item.low ?? 0, high: item.high ?? 0 }
}

function itemRecord(label: string, low: number, high: number, quotes: ReFetchedQuote[]): string[] {
  return [
    label,
    `Range: ${low} to ${high}`,
    ...quotes.flatMap((quote) => {
      const which = quote.band ? ` (${quote.band})` : ''
      return [`Source${which}: ${quote.sourceTitle}`, quote.sourceUrl, `Quoted line${which}: ${quote.quotedLine}`]
    }),
  ]
}

function itemDescription(record: string[], conflictingPrices: number[], missed: string[]): string {
  const lines = [...record]
  for (const line of missed) {
    lines.push(`Flagged for review. The ${line} was not re-fetched.`)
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
  missed: string[],
): string {
  const lines = [...record]
  for (const line of missed) {
    lines.push(`Flagged price: the ${line} was not re-fetched.`)
  }
  if (conflictingPrices.length > 0) {
    lines.push(`Flagged price: conflicting price ${conflictingPrices.join(', ')}.`)
  }
  for (const entry of disagreements) {
    lines.push(`Smaller disagreement: ${entry.from} states ${entry.price}. The scraped range still stands.`)
  }
  return lines.join('\n')
}

function failingAnswerFlag(place: DraftedPlace, comparison: string[]): string | null {
  const draft = place.answer
  if (!draft) return null
  if (repeatsGuideEndpoint(draft, place.items)) {
    return `Flagged for review. The drafted answer repeats a low or a high from the guide.\n${draft}`
  }
  if (comparison.some((sentence) => sentence.length > 0 && draft.includes(sentence))) {
    return `Flagged for review. The drafted answer restates the comparison.\n${draft}`
  }
  return null
}

function repeatsGuideEndpoint(answer: string, items: DraftedItem[]): boolean {
  const present = numbersIn(answer)
  return guideEndpoints(items).some((endpoint) => present.includes(endpoint))
}

function guideEndpoints(items: DraftedItem[]): number[] {
  const endpoints: number[] = []
  for (const item of items) {
    if (item.bands) {
      for (const band of item.bands) endpoints.push(band.low, band.high)
    }
    if (item.low != null) endpoints.push(item.low)
    if (item.high != null) endpoints.push(item.high)
  }
  return endpoints
}

function numbersIn(text: string): number[] {
  const matches = text.matchAll(/(?<!\d)(?:\d{1,3}(?:,\d{3})+|\d+)(?!\d)/g)
  return [...matches].map((match) => Number(match[0].replaceAll(',', '')))
}

function sourcedBrief(claims: BriefClaim[] | undefined): { text?: string; notes: string[] } {
  if (!claims?.length) return { notes: [] }
  const unsourced = claims.filter((claim) => !claim.quotedLine?.trim())
  if (unsourced.length > 0) {
    return {
      notes: unsourced.map(
        (claim) => `Flagged for review. The brief claim has no quoted line.\n${claim.text}`,
      ),
    }
  }
  return {
    text: claims.map((claim) => claim.text).join(' '),
    notes: claims.map((claim) => `Quoted line: ${claim.quotedLine}`),
  }
}

function illegalBandReason(item: DraftedItem): string | null {
  if (!item.bands) return null
  if (item.low != null || item.high != null || item.context != null) return 'has a range beside its bands'
  if (item.bands.length === 1) return 'has one band'
  if (!item.bands.some((band) => band.name === 'mid-range')) return 'has bands without mid-range'
  return null
}

function catalogueItems(items: DraftedItem[], currentItems: PriceItem[] | undefined): PriceItem[] {
  return items.flatMap((item) => {
    if (!illegalBandReason(item)) return [catalogueItem(item)]
    const current = currentItems?.find((candidate) => candidate.id === item.id)
    if (current && !illegalBandReason(current)) return [catalogueItem(current)]
    return []
  })
}

function cataloguePlace(
  place: DraftedPlace,
  answer: string | undefined,
  brief: string | undefined,
  items: PriceItem[],
): DraftedPlace {
  return {
    slug: place.slug,
    name: place.name,
    kind: place.kind,
    reviewDate: place.reviewDate,
    items,
    sources: place.sources.map((source) => ({ title: source.title, url: source.url })),
    ...(answer ? { answer } : {}),
    ...(brief ? { brief } : {}),
    ...(place.groups
      ? { groups: place.groups.map((group) => ({ heading: group.heading, items: [...group.items] })) }
      : {}),
  }
}

function catalogueItem(item: DraftedItem): PriceItem {
  if (item.bands) {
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
    low: item.low ?? 0,
    high: item.high ?? 0,
    context: item.context ?? '',
  }
}
