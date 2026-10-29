import type { ItemSearchPrices, ReFetchedQuote } from './outcome'

type StatedSearchPrice = ItemSearchPrices['featuredSnippet']

type TextItem = {
  title?: string
  snippet?: string
  list?: TextItem[]
}

type AnswerBox = {
  type?: string
  snippet?: string
  answer?: string
  list?: Array<string | TextItem>
}

type OverviewBlock = {
  snippet?: string
  list?: TextItem[]
  text_blocks?: OverviewBlock[]
  table?: Array<Array<string | { snippet?: string }>>
}

export type SerpApiSearchPayload = {
  answer_box?: AnswerBox
  featured_snippet?: { snippet?: string }
  ai_overview?: {
    text_blocks?: OverviewBlock[]
    error?: string
    page_token?: string
    references?: Array<{ snippet?: string; link?: string }>
  }
}

export type FirecrawlScrape = {
  markdown?: string
  data?: { markdown?: string }
  metadata?: { title?: string; sourceURL?: string; url?: string }
}

export function reFetchedQuote(
  scrape: FirecrawlScrape | string,
  quote: Omit<ReFetchedQuote, 'refetched'>,
): ReFetchedQuote {
  const markdown = typeof scrape === 'string' ? scrape : (scrape.markdown ?? scrape.data?.markdown ?? '')
  return {
    ...quote,
    refetched: markdown.includes(quote.quotedLine),
  }
}

export function searchPricesFromPayload(payload: SerpApiSearchPayload): {
  featuredSnippet: StatedSearchPrice
  aiOverview: StatedSearchPrice
} {
  return {
    featuredSnippet: statedPrice(featuredSnippetText(payload)),
    aiOverview: statedPrice(aiOverviewText(payload.ai_overview)),
  }
}

const COP_AMOUNT =
  /(?:COP\s*(\d{1,3}(?:[.,]\d{3})+|\d+)|(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(?:COP|pesos)\b)/i

function statedPrice(text: string): StatedSearchPrice {
  const match = text.match(COP_AMOUNT)
  const raw = match?.[1] ?? match?.[2]
  if (!raw) return 'no price'
  return parseGrouped(raw)
}

function parseGrouped(raw: string): number {
  if (raw.includes(',') || /^\d{1,3}(?:\.\d{3})+$/.test(raw)) return Number(raw.replaceAll(/[.,]/g, ''))
  return Number(raw)
}

function featuredSnippetText(payload: SerpApiSearchPayload): string {
  const box = payload.answer_box
  if (box?.type === 'organic_result') {
    return [box.snippet, box.answer, ...listText(box.list)].filter((part) => part).join('\n')
  }
  return payload.featured_snippet?.snippet ?? ''
}

function aiOverviewText(overview: SerpApiSearchPayload['ai_overview']): string {
  if (!overview?.text_blocks) return ''
  return blockText(overview.text_blocks)
}

function blockText(blocks: OverviewBlock[]): string {
  const parts: string[] = []
  for (const block of blocks) {
    if (block.snippet) parts.push(block.snippet)
    parts.push(...listText(block.list))
    if (block.text_blocks) parts.push(blockText(block.text_blocks))
    for (const row of block.table ?? []) {
      for (const cell of row) {
        if (typeof cell === 'string') parts.push(cell)
        else if (cell.snippet) parts.push(cell.snippet)
      }
    }
  }
  return parts.join('\n')
}

function listText(list: ReadonlyArray<string | TextItem> | undefined): string[] {
  const parts: string[] = []
  for (const item of list ?? []) {
    if (typeof item === 'string') {
      parts.push(item)
      continue
    }
    if (item.title) parts.push(item.title)
    if (item.snippet) parts.push(item.snippet)
    if (item.list) parts.push(...listText(item.list))
  }
  return parts
}
