import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { loadCatalogue, repoRoot, validateCatalogue } from '../../../scripts/render-guides.mjs'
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
  it('writes the source, check date and check status onto each re-fetched item', () => {
    const quote = { itemId: 'coffee', sourceTitle: source.title, sourceUrl: source.url, quotedLine, refetched: true }
    const run = (featuredSnippet: number | 'no price', searchChecked: boolean) =>
      researchOutcome({
        place: coffeePlace(),
        quotes: [quote],
        searchPrices: [{ itemId: 'coffee', featuredSnippet, aiOverview: 'no price' }],
        checkedOn: '2026-11-12',
        searchChecked,
      }).catalogue.items[0]

    expect(run(15000, true)).toMatchObject({
      source: { title: source.title, url: source.url },
      checked: '2026-11-12',
      check: 'verified',
      searchChecked: true,
    })
    expect(run(90000, true)).toMatchObject({ check: 'hand-checked' })
    expect(run('no price', false)).toMatchObject({ check: 'verified', searchChecked: false })
  })

  it('leaves an item without provenance when its quote was not re-fetched', () => {
    const item = researchOutcome({
      place: coffeePlace(),
      quotes: [{ itemId: 'coffee', sourceTitle: source.title, sourceUrl: source.url, quotedLine, refetched: false }],
      searchPrices: [{ itemId: 'coffee', featuredSnippet: 'no price', aiOverview: 'no price' }],
      checkedOn: '2026-11-12',
    }).catalogue.items[0]
    expect(item).not.toHaveProperty('source')
    expect(item).not.toHaveProperty('checked')
  })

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
    expect(prompt).toContain('exactly, character for character')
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

  it('keeps the current answer when the drafted answer repeats a printed low or high', () => {
    const draftedAnswer = 'A set lunch is COP 12,000 to 15,000'
    const currentAnswer = currentCartagenaAnswer()
    const place = {
      ...coffeePlace(),
      answer: draftedAnswer,
      items: [
        {
          id: 'lunch',
          label: 'Casual lunch',
          low: 12000,
          high: 15000,
          context: 'A set lunch in a local restaurant.',
        },
      ],
    }

    const result = researchOutcome({
      place,
      quotes: [
        {
          itemId: 'lunch',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine,
          refetched: true,
        },
      ],
      searchPrices: [{ itemId: 'lunch', featuredSnippet: 13000, aiOverview: 'no price' }],
      currentAnswer,
    })

    expect(result.catalogue.answer).toBe(currentAnswer)
    expect(result.catalogue.answer).not.toBe(draftedAnswer)
    expect(JSON.stringify(result.catalogue)).not.toContain(draftedAnswer)
    expect(result.description).toContain(draftedAnswer)
    expect(result.description).toContain('Flagged for review. The drafted answer repeats a low or a high from the guide.')
    expect(result.flaggedPrices).toEqual([])
    expect(result.catalogue.items).toEqual(place.items)
    expect(result.log).toContain('Accepted 1 of 1')
  })

  it('keeps a drafted answer when a longer number only contains a guide endpoint', () => {
    const draftedAnswer = 'A long taxi ride came to COP 112000.'
    const place = {
      ...coffeePlace(),
      answer: draftedAnswer,
      items: [
        {
          id: 'lunch',
          label: 'Casual lunch',
          low: 12000,
          high: 15000,
          context: 'A set lunch in a local restaurant.',
        },
      ],
    }

    const result = researchOutcome({
      place,
      quotes: [
        {
          itemId: 'lunch',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine,
          refetched: true,
        },
      ],
      searchPrices: [{ itemId: 'lunch', featuredSnippet: 13000, aiOverview: 'no price' }],
      currentAnswer: currentCartagenaAnswer(),
    })

    expect(result.catalogue.answer).toBe(draftedAnswer)
    expect(result.description).not.toContain('repeats a low or a high')
  })

  it('keeps the current answer when the drafted answer repeats a band low or high', () => {
    const draftedAnswer = 'A bottle of water is COP 12,000 in a restaurant.'
    const currentAnswer = currentCartagenaAnswer()
    const place = { ...bandedWaterPlace(), answer: draftedAnswer }

    const result = researchOutcome({
      place,
      quotes: [waterQuote()],
      searchPrices: [{ itemId: 'water', featuredSnippet: 8000, aiOverview: 'no price' }],
      currentAnswer,
    })

    expect(result.catalogue.answer).toBe(currentAnswer)
    expect(JSON.stringify(result.catalogue)).not.toContain(draftedAnswer)
    expect(result.description).toContain(draftedAnswer)
    expect(result.description).toContain('Flagged for review. The drafted answer repeats a low or a high from the guide.')
    expect(result.catalogue.items).toEqual(place.items)
  })

  it('keeps the current answer when the drafted answer restates the comparison', () => {
    const draftedAnswer = 'Salento is the cheapest city. A tourist still spends more in Cartagena.'
    const currentAnswer = currentCartagenaAnswer()
    const place = { ...coffeePlace(), answer: draftedAnswer }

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
      searchPrices: [{ itemId: 'coffee', featuredSnippet: 15000, aiOverview: 'no price' }],
      comparison: ['The country average is COP 9,000 for coffee.', 'Salento is the cheapest city.'],
      currentAnswer,
    })

    expect(result.catalogue.answer).toBe(currentAnswer)
    expect(JSON.stringify(result.catalogue)).not.toContain(draftedAnswer)
    expect(result.description).toContain(draftedAnswer)
    expect(result.description).toContain('Flagged for review. The drafted answer restates the comparison.')
    expect(result.catalogue.items).toEqual(place.items)
    expect(result.flaggedPrices).toEqual([])
  })

  it('writes a drafted answer that does not repeat a guide endpoint or a comparison sentence', () => {
    const draftedAnswer = 'Cartagena costs more than a small town for a tourist.'
    const place = { ...coffeePlace(), answer: draftedAnswer }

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
      searchPrices: [{ itemId: 'coffee', featuredSnippet: 15000, aiOverview: 'no price' }],
      comparison: ['Salento is the cheapest city.'],
      currentAnswer: currentCartagenaAnswer(),
    })

    expect(result.catalogue.answer).toBe(draftedAnswer)
    expect(result.description).not.toContain('The drafted answer')
    expect(result.flaggedPrices).toEqual([])
  })

  it('omits the answer when the drafted answer fails and no current answer was supplied', () => {
    const draftedAnswer = 'A set lunch is COP 12,000 to 15,000'
    const place = {
      ...coffeePlace(),
      answer: draftedAnswer,
      items: [
        {
          id: 'lunch',
          label: 'Casual lunch',
          low: 12000,
          high: 15000,
          context: 'A set lunch in a local restaurant.',
        },
      ],
    }

    const result = researchOutcome({
      place,
      quotes: [
        {
          itemId: 'lunch',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine,
          refetched: true,
        },
      ],
      searchPrices: [{ itemId: 'lunch', featuredSnippet: 13000, aiOverview: 'no price' }],
    })

    expect(result.catalogue).not.toHaveProperty('answer')
    expect(JSON.stringify(result.catalogue)).not.toContain(draftedAnswer)
    expect(result.description).toContain(draftedAnswer)
    expect(result.catalogue.items).toEqual(place.items)
  })

  it('writes a brief from claims that each have a quoted line, and keeps those quotes off the place', () => {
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
      searchPrices: [{ itemId: 'coffee', featuredSnippet: 15000, aiOverview: 'no price' }],
      brief: [
        {
          text: 'Tourism employs one worker in five.',
          quotedLine: 'One worker in five in the historic centre depends on visitors.',
        },
        {
          text: 'About two million people visit in a year.',
          quotedLine: 'The port received about two million visitors in 2024.',
        },
      ],
    })

    expect(result.catalogue.brief).toBe(
      'Tourism employs one worker in five. About two million people visit in a year.',
    )
    expect(result.description).toContain('One worker in five in the historic centre depends on visitors.')
    expect(result.description).toContain('The port received about two million visitors in 2024.')
    expect(JSON.stringify(result.catalogue)).not.toContain(
      'One worker in five in the historic centre depends on visitors.',
    )
    expect(JSON.stringify(result.catalogue)).not.toContain('The port received about two million visitors in 2024.')
    expect(JSON.stringify(result.catalogue)).not.toContain('quotedLine')
    expect(result.catalogue.items).toEqual(place.items)
  })

  it('omits the brief and flags a claim that has no quoted line', () => {
    const unsourced = 'Tourism employs one worker in five.'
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
      searchPrices: [{ itemId: 'coffee', featuredSnippet: 15000, aiOverview: 'no price' }],
      brief: [
        { text: unsourced },
        {
          text: 'About two million people visit in a year.',
          quotedLine: 'The port received about two million visitors in 2024.',
        },
      ],
    })

    expect(result.catalogue).not.toHaveProperty('brief')
    expect(JSON.stringify(result.catalogue)).not.toContain(unsourced)
    expect(JSON.stringify(result.catalogue)).not.toContain('About two million people visit in a year.')
    expect(JSON.stringify(result.catalogue)).not.toContain('The port received about two million visitors in 2024.')
    expect(result.description).toContain('Flagged for review. The brief claim has no quoted line.')
    expect(result.description).toContain(unsourced)
    expect(result.catalogue.items).toEqual(place.items)
    expect(result.flaggedPrices).toEqual([])
    expect(result.log).toContain('Accepted 1 of 1')
  })

  it('keeps the current item when the draft has one band, and does not count that band as accepted', () => {
    const currentLunch = {
      id: 'lunch',
      label: 'Casual lunch',
      low: 18000,
      high: 24000,
      context: 'A set lunch in a local restaurant.',
    }
    const place = {
      ...coffeePlace(),
      items: [
        ...coffeePlace().items,
        {
          id: 'lunch',
          label: 'Casual lunch',
          bands: [
            {
              name: 'mid-range' as const,
              low: 12000,
              high: 15000,
              buys: 'A set lunch in a local restaurant.',
            },
          ],
        },
      ],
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
          itemId: 'lunch',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine: 'A set lunch in Getsemaní was listed at COP 14000.',
          refetched: true,
        },
      ],
      searchPrices: [
        { itemId: 'coffee', featuredSnippet: 15000, aiOverview: 'no price' },
        { itemId: 'lunch', featuredSnippet: 13000, aiOverview: 'no price' },
      ],
      currentItems: [currentLunch],
    })

    expect(result.catalogue.items).toEqual([...coffeePlace().items, currentLunch])
    expect(result.description).toContain('lunch has one band')
    expect(result.flaggedPrices).toEqual([])
    expect(result.log).toContain('Accepted 1 of 2')
  })

  it('keeps the current item when the draft has bands without mid-range', () => {
    const currentLunch = {
      id: 'lunch',
      label: 'Casual lunch',
      low: 18000,
      high: 24000,
      context: 'A set lunch in a local restaurant.',
    }
    const place = {
      ...coffeePlace(),
      items: [
        ...coffeePlace().items,
        {
          id: 'lunch',
          label: 'Casual lunch',
          bands: [
            {
              name: 'budget' as const,
              low: 8000,
              high: 10000,
              buys: 'A set lunch from a street fonda.',
            },
            {
              name: 'luxury' as const,
              low: 40000,
              high: 60000,
              buys: 'A tasting menu in the Walled City.',
            },
          ],
        },
      ],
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
          itemId: 'lunch',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine: 'A set lunch in Getsemaní was listed at COP 14000.',
          refetched: true,
        },
      ],
      searchPrices: [
        { itemId: 'coffee', featuredSnippet: 15000, aiOverview: 'no price' },
        { itemId: 'lunch', featuredSnippet: 20000, aiOverview: 'no price' },
      ],
      currentItems: [currentLunch],
    })

    expect(result.catalogue.items).toEqual([...coffeePlace().items, currentLunch])
    expect(result.description).toContain('lunch has bands without mid-range')
    expect(result.flaggedPrices).toEqual([])
    expect(result.log).toContain('Accepted 1 of 2')
  })

  it('keeps the current item when the draft has a range beside its bands', () => {
    const currentLunch = {
      id: 'lunch',
      label: 'Casual lunch',
      low: 18000,
      high: 24000,
      context: 'A set lunch in a local restaurant.',
    }
    const place = {
      ...coffeePlace(),
      items: [
        ...coffeePlace().items,
        {
          id: 'lunch',
          label: 'Casual lunch',
          low: 12000,
          high: 35000,
          context: 'A set lunch across the old city.',
          bands: [
            {
              name: 'budget' as const,
              low: 12000,
              high: 15000,
              buys: 'A set lunch in Getsemaní or around Bazurto.',
            },
            {
              name: 'mid-range' as const,
              low: 28000,
              high: 35000,
              buys: 'The same set lunch inside the walls.',
            },
          ],
        },
      ],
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
          itemId: 'lunch',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine: 'A set lunch in Getsemaní was listed at COP 14000.',
          refetched: true,
        },
      ],
      searchPrices: [
        { itemId: 'coffee', featuredSnippet: 15000, aiOverview: 'no price' },
        { itemId: 'lunch', featuredSnippet: 20000, aiOverview: 'no price' },
      ],
      currentItems: [currentLunch],
    })

    expect(result.catalogue.items).toEqual([...coffeePlace().items, currentLunch])
    expect(result.description).toContain('lunch has a range beside its bands')
    expect(result.flaggedPrices).toEqual([])
    expect(result.log).toContain('Accepted 1 of 2')
  })

  it('returns a full city basket that passes the catalogue validator when an illegal band is replaced', () => {
    const currentLunch = cityRange('lunch', 'Casual lunch', 18000, 24000)
    const coffee = cityRange('coffee', 'Coffee', 10000, 16000)
    const beer = cityRange('beer', 'Local beer', 9000, 11000)
    const water = cityRange('water', 'Bottled water', 2000, 5000)
    const taxi = cityRange('taxi', 'Short taxi', 15000, 19000)
    const transit = cityRange('transit', 'City bus', 4000, 4000)
    const dinner = cityRange('dinner', 'Dinner', 20000, 40000)
    const draftedLunch = {
      id: 'lunch',
      label: 'Casual lunch',
      bands: [
        {
          name: 'mid-range' as const,
          low: 12000,
          high: 15000,
          buys: 'A set lunch in a local restaurant.',
        },
      ],
    }
    const place = {
      ...coffeePlace(),
      items: [coffee, draftedLunch, beer, water, taxi, transit, dinner],
    }
    const snippets = [
      ['coffee', 14000],
      ['lunch', 13000],
      ['beer', 10000],
      ['water', 3000],
      ['taxi', 17000],
      ['transit', 4000],
      ['dinner', 30000],
    ] as const

    const result = researchOutcome({
      place,
      quotes: snippets.map(([itemId]) => ({
        itemId,
        sourceTitle: source.title,
        sourceUrl: source.url,
        quotedLine: `${itemId} was listed in the October check.`,
        refetched: true,
      })),
      searchPrices: snippets.map(([itemId, featuredSnippet]) => ({
        itemId,
        featuredSnippet,
        aiOverview: 'no price' as const,
      })),
      currentItems: [currentLunch],
    })

    expect(result.catalogue.items).toEqual([coffee, currentLunch, beer, water, taxi, transit, dinner])
    expect(result.description).toContain('lunch has one band')
    expect(result.log).toContain('Accepted 6 of 7')
    expect(() =>
      validateCatalogue({
        countries: [colombiaCountry()],
        places: [{ ...result.catalogue, countrySlug: 'colombia' }],
      }),
    ).not.toThrow()
  })

  it('returns a passing price together with a failing answer, an unsourced brief, and an illegal band', () => {
    const draftedAnswer = 'A set lunch is COP 12,000 to 15,000'
    const unsourced = 'Tourism employs one worker in five.'
    const currentAnswer = currentCartagenaAnswer()
    const coffee = cityRange('coffee', 'Coffee', 10000, 16000)
    const currentLunch = cityRange('lunch', 'Casual lunch', 18000, 24000)
    const place = {
      ...coffeePlace(),
      answer: draftedAnswer,
      items: [
        coffee,
        {
          id: 'lunch',
          label: 'Casual lunch',
          bands: [
            {
              name: 'mid-range' as const,
              low: 12000,
              high: 15000,
              buys: 'A set lunch in a local restaurant.',
            },
          ],
        },
      ],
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
          itemId: 'lunch',
          sourceTitle: source.title,
          sourceUrl: source.url,
          quotedLine: 'A set lunch in Getsemaní was listed at COP 14000.',
          refetched: true,
        },
      ],
      searchPrices: [
        { itemId: 'coffee', featuredSnippet: 14000, aiOverview: 'no price' },
        { itemId: 'lunch', featuredSnippet: 13000, aiOverview: 'no price' },
      ],
      comparison: ['Salento is the cheapest city.'],
      currentAnswer,
      currentItems: [currentLunch],
      brief: [
        { text: unsourced },
        {
          text: 'About two million people visit in a year.',
          quotedLine: 'The port received about two million visitors in 2024.',
        },
      ],
    })

    expect(result.catalogue.items).toEqual([coffee, currentLunch])
    expect(result.catalogue.answer).toBe(currentAnswer)
    expect(result.catalogue).not.toHaveProperty('brief')
    expect(result.flaggedPrices).toEqual([])
    expect(result.log).toContain('Accepted 1 of 2')
    expect(result.description).toContain(draftedAnswer)
    expect(result.description).toContain('repeats a low or a high')
    expect(result.description).toContain('The brief claim has no quoted line.')
    expect(result.description).toContain(unsourced)
    expect(result.description).toContain('lunch has one band')
    expect(JSON.stringify(result.catalogue)).not.toContain(draftedAnswer)
    expect(JSON.stringify(result.catalogue)).not.toContain(unsourced)
    expect(JSON.stringify(result.catalogue)).not.toContain('The port received about two million visitors in 2024.')
  })

  it('still accepts the committed catalogue after Cartagena is drafted without repeating guide figures', () => {
    const catalogue = loadCatalogue(repoRoot)
    const cartagena = catalogue.places.find((place: { slug: string }) => place.slug === 'cartagena')
    expect(cartagena.answer).toContain('Cartagena is the dearest city in Colombia for a tourist.')
    expect(cartagena.answer).not.toContain('COP 12,000 to 15,000')
    expect(cartagena.brief).toContain('5.5 million passengers')
    expect(() => validateCatalogue(catalogue)).not.toThrow()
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

function cityRange(id: string, label: string, low: number, high: number) {
  return {
    id,
    label,
    low,
    high,
    context: `A typical ${label.toLowerCase()} for a tourist in the city.`,
  }
}

function colombiaCountry() {
  return {
    slug: 'colombia',
    name: 'Colombia',
    iso: 'CO',
    currency: 'COP',
    currencyName: 'Colombian peso',
    symbol: 'COP',
    minorUnits: 0,
    timezone: 'America/Bogota',
  }
}

function currentCartagenaAnswer(): string {
  const path = join(
    dirname(fileURLToPath(import.meta.url)),
    '../../../data/catalogue/places/colombia/cartagena.json',
  )
  const place = JSON.parse(readFileSync(path, 'utf8'))
  if (typeof place.answer !== 'string') throw new Error('Cartagena is missing its answer')
  return place.answer
}

describe('a band with its own source', () => {
  const focaccino = { title: 'Focaccino, Hakuba (official site)', url: 'https://www.focaccinohakuba.com/' }
  const calico = { title: 'Calico, Hakuba: Nagano Komachi', url: 'https://www.web-komachi.com/?p=146680' }
  const budgetLine = ' Margherita ¥700\n Blue Cheese & Honey ¥700\n\nFocaccia Sandwiches\n\n Bologna Sausage & Mozzarella ¥1,000'
  const midLine = 'ダブルダウン　　1,900円\nスマッシュファラフェルバーガー　　1,700円'

  function lunchPlace() {
    return {
      slug: 'hakuba',
      name: 'Hakuba',
      kind: 'city' as const,
      reviewDate: '2026-12',
      items: [
        {
          id: 'lunch',
          label: 'Casual lunch',
          bands: [
            { name: 'budget' as const, low: 700, high: 1000, buys: 'Focaccia at Focaccino, by JR Hakuba Station.' },
            { name: 'mid-range' as const, low: 1700, high: 1900, buys: 'A burger at Calico in Echoland.' },
          ],
        },
      ],
      sources: [focaccino, calico],
    }
  }

  function bandQuotes(midRefetched = true) {
    return [
      { itemId: 'lunch', band: 'budget' as const, sourceTitle: focaccino.title, sourceUrl: focaccino.url, quotedLine: budgetLine, refetched: true },
      { itemId: 'lunch', band: 'mid-range' as const, sourceTitle: calico.title, sourceUrl: calico.url, quotedLine: midLine, refetched: midRefetched },
    ]
  }

  it('writes each band its own source, check date and check status, and none on the item', () => {
    const result = researchOutcome({
      place: lunchPlace(),
      quotes: bandQuotes(),
      searchPrices: [{ itemId: 'lunch', featuredSnippet: 'no price', aiOverview: 'no price' }],
      checkedOn: '2026-12-04',
      searchChecked: true,
    })
    const [lunch] = result.catalogue.items
    expect(result.flaggedPrices).toEqual([])
    expect(lunch).not.toHaveProperty('source')
    expect(lunch).toMatchObject({
      bands: [
        { name: 'budget', source: focaccino, checked: '2026-12-04', check: 'verified', searchChecked: true },
        { name: 'mid-range', source: calico, checked: '2026-12-04', check: 'verified', searchChecked: true },
      ],
    })
    expect(result.log).toContain('Accepted 1 of 1.')
    expect(result.description).toContain(`Source (budget): ${focaccino.title}`)
    expect(result.description).toContain(`Source (mid-range): ${calico.title}`)
    expect(result.description).toContain(midLine)
  })

  it('flags the item when one band quote was not re-fetched, and leaves that band without a source', () => {
    const result = researchOutcome({
      place: lunchPlace(),
      quotes: bandQuotes(false),
      searchPrices: [{ itemId: 'lunch', featuredSnippet: 'no price', aiOverview: 'no price' }],
      checkedOn: '2026-12-04',
    })
    expect(result.flaggedPrices).toMatchObject([
      { itemId: 'lunch', sourceUrl: calico.url, quotedLine: midLine, quotedLineRefetched: false },
    ])
    expect(result.description).toContain('Flagged for review. The mid-range quoted line was not re-fetched.')
    const [lunch] = result.catalogue.items as { bands: Record<string, unknown>[] }[]
    expect(lunch.bands[0]).toMatchObject({ source: focaccino, check: 'hand-checked' })
    expect(lunch.bands[1]).not.toHaveProperty('source')
    expect(result.log).toContain('Accepted 0 of 1.')
  })

  it('refuses a draft that gives some bands a quote and leaves one without', () => {
    expect(() =>
      researchOutcome({
        place: lunchPlace(),
        quotes: bandQuotes().slice(0, 1),
        searchPrices: [{ itemId: 'lunch', featuredSnippet: 'no price', aiOverview: 'no price' }],
      }),
    ).toThrow('Missing quoted line for lunch mid-range')
  })
})

describe('a band set from several restaurants', () => {
  const focaccino = { title: 'Focaccino, Hakuba (official site)', url: 'https://www.focaccinohakuba.com/' }
  const sora8 = { title: 'Hakuba SORA 8 menu (official site)', url: 'https://hakubasora8.com/' }
  const calico = { title: 'Calico, Hakuba: Nagano Komachi', url: 'https://www.web-komachi.com/?p=146680' }

  function place() {
    return {
      slug: 'hakuba',
      name: 'Hakuba',
      kind: 'city' as const,
      reviewDate: '2026-12',
      items: [
        {
          id: 'lunch',
          label: 'Casual lunch',
          bands: [
            { name: 'budget' as const, low: 700, high: 1800, buys: 'Focaccia at Focaccino, or a margherita at SORA 8.' },
            { name: 'mid-range' as const, low: 1700, high: 1900, buys: 'A burger at Calico in Echoland.' },
          ],
        },
      ],
      sources: [focaccino, sora8, calico],
    }
  }

  function quotes(soraRefetched = true) {
    return [
      { itemId: 'lunch', band: 'budget' as const, low: 700, high: 1000, sourceTitle: focaccino.title, sourceUrl: focaccino.url, quotedLine: 'Margherita ¥700 … Bologna ¥1,000', refetched: true },
      { itemId: 'lunch', band: 'budget' as const, low: 1000, high: 1800, sourceTitle: sora8.title, sourceUrl: sora8.url, quotedLine: 'マルゲリータ L ¥1,800\nS ¥1,000', refetched: soraRefetched },
      { itemId: 'lunch', band: 'mid-range' as const, sourceTitle: calico.title, sourceUrl: calico.url, quotedLine: 'ダブルダウン 1,900円 スマッシュ 1,700円', refetched: true },
    ]
  }

  it('writes each restaurant as a point on the band, with its own price', () => {
    const result = researchOutcome({
      place: place(),
      quotes: quotes(),
      searchPrices: [{ itemId: 'lunch', featuredSnippet: 'no price', aiOverview: 'no price' }],
      checkedOn: '2026-12-07',
      searchChecked: true,
    })
    const [lunch] = result.catalogue.items as { bands: Record<string, unknown>[] }[]
    expect(result.flaggedPrices).toEqual([])
    expect(lunch.bands[0]).not.toHaveProperty('source')
    expect(lunch.bands[0]).toMatchObject({
      points: [
        { source: focaccino, low: 700, high: 1000, checked: '2026-12-07', check: 'verified' },
        { source: sora8, low: 1000, high: 1800, checked: '2026-12-07', check: 'verified' },
      ],
    })
    expect(lunch.bands[1]).toMatchObject({ source: calico, checked: '2026-12-07' })
    expect(result.description).toContain(`Source (budget): ${sora8.title}`)
  })

  it('flags the item and writes no points when one restaurant was not re-fetched', () => {
    const result = researchOutcome({
      place: place(),
      quotes: quotes(false),
      searchPrices: [{ itemId: 'lunch', featuredSnippet: 'no price', aiOverview: 'no price' }],
      checkedOn: '2026-12-07',
    })
    expect(result.flaggedPrices).toMatchObject([{ itemId: 'lunch', sourceUrl: sora8.url, quotedLineRefetched: false }])
    const [lunch] = result.catalogue.items as { bands: Record<string, unknown>[] }[]
    expect(lunch.bands[0]).not.toHaveProperty('points')
    expect(lunch.bands[0]).not.toHaveProperty('source')
  })
})
