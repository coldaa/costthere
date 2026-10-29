import { describe, expect, it } from 'vitest'
import { reFetchedQuote, searchPricesFromPayload } from './parse'

const quote = {
  itemId: 'coffee',
  sourceTitle: 'Numbeo Cartagena prices, October 2026',
  sourceUrl: 'https://www.numbeo.com/cost-of-living/in/Cartagena',
  quotedLine: 'A regular cappuccino in Getsemaní was listed at COP 14000.',
}

describe('re-fetched quoted line', () => {
  it('marks the quoted line re-fetched when the Firecrawl scrape markdown contains it', () => {
    const result = reFetchedQuote(
      {
        markdown: `# Cartagena\n\n${quote.quotedLine}\n\nA meal costs more inside the walls.`,
        metadata: {
          title: quote.sourceTitle,
          sourceURL: quote.sourceUrl,
        },
      },
      quote,
    )

    expect(result).toEqual({ ...quote, refetched: true })
  })

  it('marks the quoted line not re-fetched when the scraped markdown does not contain it', () => {
    const result = reFetchedQuote(
      {
        markdown: 'Cartagena prices were checked in October 2026. A meal costs more inside the walls.',
        metadata: { sourceURL: quote.sourceUrl },
      },
      quote,
    )

    expect(result).toEqual({ ...quote, refetched: false })
    expect(result.quotedLine).toBe(quote.quotedLine)
  })
})

describe('search prices', () => {
  it('reads a COP amount from the featured snippet and from the AI overview', () => {
    const prices = searchPricesFromPayload({
      answer_box: {
        type: 'organic_result',
        title: 'Cost of a coffee in Cartagena',
        link: 'https://example.com/cartagena-coffee',
        snippet: 'A cappuccino in Cartagena is about COP 15,000.',
      },
      ai_overview: {
        text_blocks: [
          {
            type: 'paragraph',
            snippet: 'Coffee in the old city varies by neighbourhood.',
          },
          {
            type: 'list',
            list: [
              {
                title: 'Coffee',
                snippet: 'A regular cappuccino is COP 14,000.',
              },
            ],
          },
        ],
        references: [
          {
            title: 'A page we do not fetch',
            link: 'https://example.com/do-not-fetch',
            snippet: 'The linked page says COP 99,000.',
          },
        ],
      },
    })

    expect(prices).toEqual({ featuredSnippet: 15000, aiOverview: 14000 })
  })

  it('returns no price when the featured snippet and the AI overview state none', () => {
    const prices = searchPricesFromPayload({
      answer_box: {
        type: 'organic_result',
        snippet: 'Cartagena is a port city on the Caribbean coast of Colombia.',
        link: 'https://example.com/cartagena',
      },
      ai_overview: {
        error: "Can't generate an AI overview right now. Try again later.",
      },
    })

    expect(prices).toEqual({ featuredSnippet: 'no price', aiOverview: 'no price' })
  })

  it('does not treat a linked page, a page token, or a non-snippet answer box as a stated price', () => {
    const linkedOnly = searchPricesFromPayload({
      ai_overview: {
        text_blocks: [{ type: 'paragraph', snippet: 'Prices depend on the neighbourhood.' }],
        references: [{ snippet: 'The linked page says COP 99,000.', link: 'https://example.com/do-not-fetch' }],
      },
    })
    const tokenOnly = searchPricesFromPayload({
      ai_overview: { page_token: 'token-that-is-not-a-price', serpapi_link: 'https://serpapi.com/search.json?engine=google_ai_overview' },
    })
    const weather = searchPricesFromPayload({
      answer_box: { type: 'weather_result', snippet: 'Cartagena is COP 32 degrees.' },
    })

    expect(linkedOnly).toEqual({ featuredSnippet: 'no price', aiOverview: 'no price' })
    expect(tokenOnly).toEqual({ featuredSnippet: 'no price', aiOverview: 'no price' })
    expect(weather).toEqual({ featuredSnippet: 'no price', aiOverview: 'no price' })
  })
})
