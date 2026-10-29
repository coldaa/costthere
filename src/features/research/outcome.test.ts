import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { researchOutcome } from './outcome'

const source = {
  title: 'Numbeo Cartagena prices, October 2026',
  url: 'https://www.numbeo.com/cost-of-living/in/Cartagena',
}

const quotedLine = 'A regular cappuccino in Getsemaní was listed at COP 14000.'

function coffeePlace() {
  return {
    slug: 'cartagena',
    name: 'Cartagena',
    kind: 'city' as const,
    reviewDate: '2026-10',
    items: [
      {
        id: 'coffee',
        label: 'Coffee',
        low: 10000,
        high: 16000,
        context: 'A regular cappuccino in the city.',
      },
    ],
    sources: [source],
  }
}

describe('research outcome', () => {
  it('accepts a re-fetched quoted line when the snippet is inside the range and the overview states no price', () => {
    const place = coffeePlace()
    const result = researchOutcome({
      place,
      quotes: [
        {
          itemId: 'coffee',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine,
          refetched: true,
        },
      ],
      searchPrices: [
        {
          itemId: 'coffee',
          featuredSnippet: 15000,
          aiOverview: 'no price',
        },
      ],
    })

    expect(result.flaggedPrices).toEqual([])
    expect(result.catalogue.items).toEqual(place.items)
    expect(result.catalogue.sources).toEqual([{ title: source.title, url: source.url }])
    expect(JSON.stringify(result.catalogue)).not.toContain(quotedLine)
    expect(JSON.stringify(result.catalogue)).not.toContain('quotedLine')
  })

  it('accepts a featured snippet of 32000, exactly double the drafted high, when the overview states no price', () => {
    const result = researchOutcome({
      place: coffeePlace(),
      quotes: [
        {
          itemId: 'coffee',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine,
          refetched: true,
        },
      ],
      searchPrices: [
        {
          itemId: 'coffee',
          featuredSnippet: 32000,
          aiOverview: 'no price',
        },
      ],
    })

    expect(result.flaggedPrices).toEqual([])
    expect(result.catalogue.items[0]).toMatchObject({ low: 10000, high: 16000 })
  })

  it('flags a featured snippet of 32001 when the overview states no price, and keeps the drafted range', () => {
    const place = coffeePlace()
    const result = researchOutcome({
      place,
      quotes: [
        {
          itemId: 'coffee',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine,
          refetched: true,
        },
      ],
      searchPrices: [
        {
          itemId: 'coffee',
          featuredSnippet: 32001,
          aiOverview: 'no price',
        },
      ],
    })

    expect(result.flaggedPrices).toEqual([
      {
        itemId: 'coffee',
        label: 'Coffee',
        low: 10000,
        high: 16000,
        quotedLine,
        sourceTitle: source.title,
        sourceUrl: source.url,
        conflictingPrices: [32001],
        quotedLineRefetched: true,
      },
    ])
    expect(result.description).toContain('10000 to 16000')
    expect(result.description).toContain(quotedLine)
    expect(result.description).toContain('32001')
    expect(result.catalogue.items).toEqual(place.items)
  })

  it('accepts an AI overview of 5000, exactly half the drafted low, when the featured snippet states no price', () => {
    const result = researchOutcome({
      place: coffeePlace(),
      quotes: [
        {
          itemId: 'coffee',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine,
          refetched: true,
        },
      ],
      searchPrices: [
        {
          itemId: 'coffee',
          featuredSnippet: 'no price',
          aiOverview: 5000,
        },
      ],
    })

    expect(result.flaggedPrices).toEqual([])
    expect(result.catalogue.items[0]).toMatchObject({ low: 10000, high: 16000 })
  })

  it('flags an AI overview of 4999 when the featured snippet states no price', () => {
    const place = coffeePlace()
    const result = researchOutcome({
      place,
      quotes: [
        {
          itemId: 'coffee',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine,
          refetched: true,
        },
      ],
      searchPrices: [
        {
          itemId: 'coffee',
          featuredSnippet: 'no price',
          aiOverview: 4999,
        },
      ],
    })

    expect(result.flaggedPrices).toEqual([
      {
        itemId: 'coffee',
        label: 'Coffee',
        low: 10000,
        high: 16000,
        quotedLine,
        sourceTitle: source.title,
        sourceUrl: source.url,
        conflictingPrices: [4999],
        quotedLineRefetched: true,
      },
    ])
    expect(result.description).toContain('10000 to 16000')
    expect(result.description).toContain(quotedLine)
    expect(result.description).toContain('4999')
    expect(result.catalogue.items).toEqual(place.items)
  })

  it('flags a quoted line that was not re-fetched even when the search price is inside the multiple', () => {
    const place = coffeePlace()
    const result = researchOutcome({
      place,
      quotes: [
        {
          itemId: 'coffee',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine,
          refetched: false,
        },
      ],
      searchPrices: [
        {
          itemId: 'coffee',
          featuredSnippet: 20000,
          aiOverview: 'no price',
        },
      ],
    })

    expect(result.flaggedPrices).toEqual([
      {
        itemId: 'coffee',
        label: 'Coffee',
        low: 10000,
        high: 16000,
        quotedLine,
        sourceTitle: source.title,
        sourceUrl: source.url,
        conflictingPrices: [],
        quotedLineRefetched: false,
      },
    ])
    expect(result.description).toContain('10000 to 16000')
    expect(result.description).toContain(quotedLine)
    expect(result.description).toContain('not re-fetched')
    expect(result.catalogue.items).toEqual(place.items)
  })

  it('writes a smaller disagreement to the log, leaves it unflagged, and ignores a search result with no price', () => {
    const result = researchOutcome({
      place: coffeePlace(),
      quotes: [
        {
          itemId: 'coffee',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine,
          refetched: true,
        },
      ],
      searchPrices: [
        {
          itemId: 'coffee',
          featuredSnippet: 20000,
          aiOverview: 'no price',
        },
      ],
    })

    expect(result.flaggedPrices).toEqual([])
    expect(result.catalogue.items[0]).toMatchObject({ low: 10000, high: 16000 })
    expect(result.description).not.toContain('20000')
    expect(result.log.match(/Smaller disagreement/g)).toEqual(['Smaller disagreement'])
    expect(result.log).toContain('featured snippet states 20000')
    expect(result.log).toContain('scraped range still stands')
  })

  it('lists every checked item range, source title, source URL, and quoted line in the description and the log', () => {
    const beerSource = {
      title: 'Colombia travel costs 2026, My Trip to Colombia',
      url: 'https://mytriptocolombia.com/budget-travel-cost-colombia/',
    }
    const beerQuote = 'A domestic beer in a restaurant was listed at COP 11000.'
    const place = {
      ...coffeePlace(),
      items: [
        ...coffeePlace().items,
        {
          id: 'beer',
          label: 'Local beer',
          low: 9000,
          high: 14000,
          context: 'A pint of domestic draft in a restaurant.',
        },
      ],
      sources: [source, beerSource],
    }

    const result = researchOutcome({
      place,
      quotes: [
        {
          itemId: 'coffee',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine,
          refetched: true,
        },
        {
          itemId: 'beer',
          sourceTitle: beerSource.title,
          sourceUrl: beerSource.url,
          quotedLine: beerQuote,
          refetched: true,
        },
      ],
      searchPrices: [
        { itemId: 'coffee', featuredSnippet: 15000, aiOverview: 'no price' },
        { itemId: 'beer', featuredSnippet: 11000, aiOverview: 'no price' },
      ],
    })

    for (const text of [result.description, result.log]) {
      expect(text).toContain('10000 to 16000')
      expect(text).toContain(source.title)
      expect(text).toContain(source.url)
      expect(text).toContain(quotedLine)
      expect(text).toContain('9000 to 14000')
      expect(text).toContain(beerSource.title)
      expect(text).toContain(beerSource.url)
      expect(text).toContain(beerQuote)
    }
  })

  it('counts a flagged price as not accepted', () => {
    const beerSource = {
      title: 'Colombia travel costs 2026, My Trip to Colombia',
      url: 'https://mytriptocolombia.com/budget-travel-cost-colombia/',
    }
    const place = {
      ...coffeePlace(),
      items: [
        ...coffeePlace().items,
        {
          id: 'beer',
          label: 'Local beer',
          low: 9000,
          high: 14000,
          context: 'A pint of domestic draft in a restaurant.',
        },
      ],
      sources: [source, beerSource],
    }

    const result = researchOutcome({
      place,
      quotes: [
        {
          itemId: 'coffee',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine,
          refetched: true,
        },
        {
          itemId: 'beer',
          sourceTitle: beerSource.title,
          sourceUrl: beerSource.url,
          quotedLine: 'A domestic beer in a restaurant was listed at COP 11000.',
          refetched: true,
        },
      ],
      searchPrices: [
        { itemId: 'coffee', featuredSnippet: 15000, aiOverview: 'no price' },
        { itemId: 'beer', featuredSnippet: 28001, aiOverview: 'no price' },
      ],
    })

    expect(result.flaggedPrices.map((price) => price.itemId)).toEqual(['beer'])
    expect(result.log).toContain('Accepted 1 of 2')
  })

  it('reads the conflict multiple from the supplied prompt', () => {
    const place = {
      ...coffeePlace(),
      items: [
        {
          id: 'coffee',
          label: 'Coffee',
          low: 100,
          high: 100,
          context: 'A regular cappuccino in the city.',
        },
      ],
    }
    const prompt = 'Re-fetch the quoted line from the source.\nConflict multiple: 3\n'
    const quotes = [
      {
        itemId: 'coffee',
        sourceTitle: source.title,
        sourceUrl: source.url,
        quotedLine,
        refetched: true,
      },
    ]

    const accepted = researchOutcome({
      place,
      quotes,
      searchPrices: [{ itemId: 'coffee', featuredSnippet: 300, aiOverview: 'no price' }],
      prompt,
    })
    const flagged = researchOutcome({
      place,
      quotes,
      searchPrices: [{ itemId: 'coffee', featuredSnippet: 301, aiOverview: 'no price' }],
      prompt,
    })

    expect(accepted.flaggedPrices).toEqual([])
    expect(accepted.catalogue.items[0]).toMatchObject({ low: 100, high: 100 })
    expect(flagged.flaggedPrices.map((price) => price.conflictingPrices)).toEqual([[301]])
  })

  it('states the conflict multiple once in the checker prompt', () => {
    const promptPath = join(dirname(fileURLToPath(import.meta.url)), '../../../research/checker-prompt.md')
    const prompt = readFileSync(promptPath, 'utf8')

    expect(prompt.match(/^Conflict multiple:[ \t]*\d+(?:\.\d+)?[ \t]*$/gm)).toEqual(['Conflict multiple: 2'])
    expect(prompt).toContain('re-fetch the quoted line')
    expect(prompt).toContain('featured snippet')
    expect(prompt).toContain('AI overview')
  })

  it('accepts a featured snippet of 24000 when the drafted high is the highest band', () => {
    const place = bandedWaterPlace()
    const result = researchOutcome({
      place,
      quotes: [waterQuote()],
      searchPrices: [{ itemId: 'water', featuredSnippet: 24000, aiOverview: 'no price' }],
    })

    expect(result.flaggedPrices).toEqual([])
    expect(result.catalogue.items).toEqual(place.items)
  })

  it('flags a featured snippet of 24001 for a banded item and keeps the bands', () => {
    const place = bandedWaterPlace()
    const result = researchOutcome({
      place,
      quotes: [waterQuote()],
      searchPrices: [{ itemId: 'water', featuredSnippet: 24001, aiOverview: 'no price' }],
    })

    expect(result.flaggedPrices).toEqual([
      {
        itemId: 'water',
        label: 'Bottled water',
        low: 2000,
        high: 12000,
        quotedLine: waterQuoteLine,
        sourceTitle: source.title,
        sourceUrl: source.url,
        conflictingPrices: [24001],
        quotedLineRefetched: true,
      },
    ])
    expect(result.description).toContain('2000 to 12000')
    expect(result.description).toContain(waterQuoteLine)
    expect(result.description).toContain('24001')
    expect(result.catalogue.items).toEqual(place.items)
  })
})

const waterQuoteLine = 'A 600 ml bottle of water was listed at COP 8000.'

function bandedWaterPlace() {
  return {
    ...coffeePlace(),
    items: [
      {
        id: 'water',
        label: 'Bottled water',
        bands: [
          {
            name: 'budget' as const,
            low: 2000,
            high: 2000,
            buys: 'A 600 ml bottle from a corner tienda.',
          },
          {
            name: 'mid-range' as const,
            low: 8000,
            high: 12000,
            buys: 'The same 600 ml bottle in a restaurant.',
          },
        ],
      },
    ],
  }
}

function waterQuote() {
  return {
    itemId: 'water',
    sourceTitle: source.title,
    sourceUrl: source.url,
    quotedLine: waterQuoteLine,
    refetched: true,
  }
}
