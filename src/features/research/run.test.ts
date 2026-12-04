import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { gatherCountrySources, readCountryArgs } from '../../../scripts/country-sources.mjs'
import {
  appendRunLog,
  cachedSerpPayload,
  closesLines,
  comparisonSentences,
  countrySourceQuery,
  fetchSource,
  firecrawlInvocation,
  itemsMissingSourceUrl,
  loadEnvFile,
  plainScrapeFromResponse,
  publishPlaceRun,
  readCountryBundle,
  readResearchCache,
  readRunArgs,
  RESEARCH_CACHE_TTL_MS,
  resolveCountry,
  searchResultPages,
  sourceUrlsToScrape,
  writeCountrySources,
  writePlace,
  writeResearchCache,
} from '../../../scripts/place-run.mjs'
import { reFetchedQuote, searchPricesFromPayload } from './parse'
import { placeRun } from './run'

const source = {
  title: 'Numbeo Cartagena prices, October 2026',
  url: 'https://www.numbeo.com/cost-of-living/in/Cartagena',
}

const quotedLine = 'A regular cappuccino in Getsemaní was listed at COP 14000.'

function draftedCartagena() {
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

describe('Cartagena run', () => {
  it('returns the catalogue fields, the pull request description, and the log for a re-fetched quote inside the range', () => {
    const place = draftedCartagena()
    const result = placeRun({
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
      currentPlace: { items: place.items },
      comparison: ['Salento is the cheapest city.'],
    })

    expect(result.catalogue.items).toEqual(place.items)
    expect(result.catalogue.sources).toEqual([{ title: source.title, url: source.url }])
    expect(result.description).toContain('10000 to 16000')
    expect(result.description).toContain(source.title)
    expect(result.description).toContain(source.url)
    expect(result.description).toContain(quotedLine)
    expect(result.log).toContain('Accepted 1 of 1')
    expect(result.log).toContain(quotedLine)
    expect(JSON.stringify(result.catalogue)).not.toContain(quotedLine)
    expect(JSON.stringify(result.catalogue)).not.toContain('quotedLine')
  })

  it('keeps the current answer when the drafted answer restates a comparison sentence', () => {
    const draftedAnswer = 'Salento is the cheapest city. A tourist still pays more on the coast.'
    const currentAnswer = 'A tourist pays more in Cartagena than in a small town.'
    const place = { ...draftedCartagena(), answer: draftedAnswer }

    const result = placeRun({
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
      currentPlace: { answer: currentAnswer, items: place.items },
      comparison: ['Salento is the cheapest city.'],
    })

    expect(result.catalogue.answer).toBe(currentAnswer)
    expect(result.description).toContain(draftedAnswer)
    expect(result.description).toContain('Flagged for review. The drafted answer restates the comparison.')
    expect(JSON.stringify(result.catalogue)).not.toContain(draftedAnswer)
  })

  it('omits an unsourced brief and keeps the current item when a draft has one band', () => {
    const unsourced = 'Tourism employs one worker in five.'
    const currentLunch = {
      id: 'lunch',
      label: 'Casual lunch',
      low: 18000,
      high: 24000,
      context: 'A set lunch in a local restaurant.',
    }
    const coffee = draftedCartagena().items[0]
    const place = {
      ...draftedCartagena(),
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

    const result = placeRun({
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
      currentPlace: { items: [coffee, currentLunch] },
      comparison: ['Salento is the cheapest city.'],
      brief: [{ text: unsourced }],
    })

    expect(result.catalogue.items).toEqual([coffee, currentLunch])
    expect(result.catalogue).not.toHaveProperty('brief')
    expect(result.description).toContain('Flagged for review. The brief claim has no quoted line.')
    expect(result.description).toContain(unsourced)
    expect(result.description).toContain('lunch has one band')
    expect(JSON.stringify(result.catalogue)).not.toContain(unsourced)
    expect(result.log).toContain('Accepted 1 of 2')
  })

  it('publishes the drafted place', () => {
    const place = { ...draftedCartagena(), slug: 'bogota', name: 'Bogotá' }

    const result = placeRun({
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
      currentPlace: { items: place.items },
      comparison: [],
    })

    expect(result.catalogue.slug).toBe('bogota')
    expect(result.catalogue.name).toBe('Bogotá')
  })

  it('leaves API keys out of the catalogue, the description, and the log', () => {
    const serpKey = 'serp-test-key-cartagena-17'
    const firecrawlKey = 'firecrawl-test-key-cartagena-17'
    const previousSerp = process.env.SERPAPI_API_KEY
    const previousFirecrawl = process.env.FIRECRAWL_API_KEY
    process.env.SERPAPI_API_KEY = serpKey
    process.env.FIRECRAWL_API_KEY = firecrawlKey

    try {
      const result = placeRun({
        place: draftedCartagena(),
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
        currentPlace: { items: draftedCartagena().items },
        comparison: ['Salento is the cheapest city.'],
      })
      const written = JSON.stringify(result.catalogue) + result.description + result.log

      expect(written).not.toContain(serpKey)
      expect(written).not.toContain(firecrawlKey)
    } finally {
      restoreEnv('SERPAPI_API_KEY', previousSerp)
      restoreEnv('FIRECRAWL_API_KEY', previousFirecrawl)
    }
  })

  it('returns a passing city basket of coffee, lunch, beer, water, a short taxi, transit, and dinner', () => {
    const items = [
      cityRange('coffee', 'Coffee', 10000, 16000),
      cityRange('lunch', 'Casual lunch', 18000, 24000),
      cityRange('beer', 'Local beer', 9000, 11000, 'A pint of Club Colombia in a restaurant.'),
      cityRange('water', 'Bottled water', 2000, 5000),
      cityRange('taxi', 'Short taxi', 15000, 19000),
      cityRange('transit', 'City bus', 4000, 4000),
      cityRange('dinner', 'Dinner', 20000, 40000),
    ]
    const place = { ...draftedCartagena(), items }

    const result = placeRun({
      place,
      quotes: items.map((item) => ({
        itemId: item.id,
        sourceTitle: source.title,
        sourceUrl: source.url,
        quotedLine: `${item.label} was listed in the October check.`,
        refetched: true,
      })),
      searchPrices: items.map((item) => ({
        itemId: item.id,
        featuredSnippet: item.low,
        aiOverview: 'no price' as const,
      })),
      currentPlace: { items },
      comparison: ['Salento is the cheapest city.'],
    })

    expect(result.catalogue.items.map((item) => item.id)).toEqual([
      'coffee',
      'lunch',
      'beer',
      'water',
      'taxi',
      'transit',
      'dinner',
    ])
    expect(result.log).toContain('Accepted 7 of 7')
    expect(result.catalogue.items.find((item) => item.id === 'beer')).toMatchObject({
      context: 'A pint of Club Colombia in a restaurant.',
    })
    expect(result.description).toContain('Coffee was listed in the October check.')
    expect(result.description).toContain('Dinner was listed in the October check.')
  })

  it('creates the run log on the first append and adds the next entry after it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cartagena-run-'))
    const logPath = join(dir, 'research', 'run-log.md')
    expect(existsSync(logPath)).toBe(false)

    appendRunLog(logPath, 'Accepted 1 of 1.\n\nCoffee\nRange: 10000 to 16000')
    expect(readFileSync(logPath, 'utf8')).toBe('Accepted 1 of 1.\n\nCoffee\nRange: 10000 to 16000\n')

    appendRunLog(logPath, 'Accepted 0 of 1.')
    expect(readFileSync(logPath, 'utf8')).toBe(
      'Accepted 1 of 1.\n\nCoffee\nRange: 10000 to 16000\n\nAccepted 0 of 1.\n',
    )
  })

  it('writes the Cartagena catalogue and leaves Bogotá and Lima as they are', () => {
    const root = mkdtempSync(join(tmpdir(), 'cartagena-catalogue-'))
    const bogota = join(root, 'data/catalogue/places/colombia/bogota.json')
    const lima = join(root, 'data/catalogue/places/peru/lima.json')
    mkdirSync(join(root, 'data/catalogue/places/colombia'), { recursive: true })
    mkdirSync(join(root, 'data/catalogue/places/peru'), { recursive: true })
    writeFileSync(bogota, '{"slug":"bogota"}\n')
    writeFileSync(lima, '{"slug":"lima"}\n')
    const catalogue = {
      slug: 'cartagena',
      name: 'Cartagena',
      kind: 'city' as const,
      reviewDate: '2026-10',
      items: draftedCartagena().items,
      sources: [source],
    }

    writePlace(root, 'colombia', catalogue)
    writePlace(root, 'colombia', { ...catalogue, slug: 'medellin', name: 'Medellín' })

    expect(JSON.parse(readFileSync(join(root, 'data/catalogue/places/colombia/cartagena.json'), 'utf8'))).toEqual(
      catalogue,
    )
    expect(JSON.parse(readFileSync(join(root, 'data/catalogue/places/colombia/medellin.json'), 'utf8')).slug).toBe(
      'medellin',
    )
    expect(readFileSync(bogota, 'utf8')).toBe('{"slug":"bogota"}\n')
    expect(readFileSync(lima, 'utf8')).toBe('{"slug":"lima"}\n')
    expect(existsSync(join(root, 'data/catalogue/places/colombia/palomino.json'))).toBe(false)
    expect(existsSync(join(root, 'data/catalogue/places/colombia/salento.json'))).toBe(false)
  })

  it('stops before writing the catalogue when the SerpAPI key is unset', () => {
    const root = mkdtempSync(join(tmpdir(), 'cartagena-nokey-'))
    const logPath = join(root, 'research', 'run-log.md')
    const catalogue = {
      slug: 'cartagena',
      name: 'Cartagena',
      kind: 'city' as const,
      reviewDate: '2026-10',
      items: draftedCartagena().items,
      sources: [source],
    }

    expect(() =>
      publishPlaceRun({
        countrySlug: 'colombia',
        root,
        logPath,
        env: {},
        catalogue,
        log: 'Accepted 1 of 1.',
      }),
    ).toThrow('SERPAPI_API_KEY is unset')

    expect(existsSync(join(root, 'data/catalogue/places/colombia/cartagena.json'))).toBe(false)
    expect(existsSync(logPath)).toBe(false)
  })

  it('writes the catalogue and the log without copying the SerpAPI key', () => {
    const root = mkdtempSync(join(tmpdir(), 'cartagena-keyed-'))
    const logPath = join(root, 'research', 'run-log.md')
    const key = 'serp-test-key-cartagena-17'
    const catalogue = {
      slug: 'cartagena',
      name: 'Cartagena',
      kind: 'city' as const,
      reviewDate: '2026-10',
      items: draftedCartagena().items,
      sources: [source],
    }

    publishPlaceRun({
      countrySlug: 'colombia',
      root,
      logPath,
      env: { SERPAPI_API_KEY: key },
      catalogue,
      log: 'Accepted 1 of 1.',
    })

    const cartagena = readFileSync(join(root, 'data/catalogue/places/colombia/cartagena.json'), 'utf8')
    const log = readFileSync(logPath, 'utf8')
    expect(JSON.parse(cartagena)).toEqual(catalogue)
    expect(log).toBe('Accepted 1 of 1.\n')
    expect(cartagena + log).not.toContain(key)
  })

  it('passes the place page comparison into the outcome', () => {
    const sentences = comparisonSentences('colombia', 'cartagena')
    const draftedAnswer = 'Minca is the cheapest city. A tourist still pays more on the coast.'
    const currentAnswer = 'A tourist pays more in Cartagena than in a small town.'

    expect(sentences).toEqual([
      'The country average is COP 10,579 for coffee, COP 18,625 for lunch, COP 9,500 for beer, and COP 41,688 for dinner.',
      'Minca is the cheapest city.',
    ])

    const result = placeRun({
      place: { ...draftedCartagena(), answer: draftedAnswer },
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
      currentPlace: { answer: currentAnswer, items: draftedCartagena().items },
      comparison: sentences,
    })

    expect(result.catalogue.answer).toBe(currentAnswer)
    expect(result.description).toContain('Flagged for review. The drafted answer restates the comparison.')
    expect(sentences.join(' ')).not.toContain('<a')
  })

  it('checks a fixture scrape and a fixture search payload, then writes only Cartagena', () => {
    const line = 'A regular cappuccino in Getsemaní was listed at COP 14000.'
    const quote = reFetchedQuote(
      { markdown: `# Cartagena\n\n${line}\n` },
      {
        itemId: 'coffee',
        sourceTitle: source.title,
        sourceUrl: source.url,
        quotedLine: line,
      },
    )
    const prices = searchPricesFromPayload({
      answer_box: {
        type: 'organic_result',
        snippet: 'A cappuccino in Cartagena is about COP 15,000.',
        link: 'https://example.com/do-not-fetch',
      },
      ai_overview: {
        text_blocks: [{ snippet: 'Neighbourhoods differ, and this overview states no price.' }],
      },
    })
    const result = placeRun({
      place: draftedCartagena(),
      quotes: [quote],
      searchPrices: [{ itemId: 'coffee', ...prices }],
      currentPlace: { items: draftedCartagena().items },
      comparison: ['Salento is the cheapest city.'],
    })
    const root = mkdtempSync(join(tmpdir(), 'cartagena-fixture-'))
    const logPath = join(root, 'research', 'run-log.md')
    const key = 'serp-test-key-cartagena-17'

    publishPlaceRun({
      countrySlug: 'colombia',
      root,
      logPath,
      env: { SERPAPI_API_KEY: key },
      catalogue: result.catalogue,
      log: result.log,
    })

    const written = readFileSync(join(root, 'data/catalogue/places/colombia/cartagena.json'), 'utf8')
    expect(quote.refetched).toBe(true)
    expect(prices).toEqual({ featuredSnippet: 15000, aiOverview: 'no price' })
    expect(JSON.parse(written).items).toEqual(draftedCartagena().items)
    expect(written).not.toContain(line)
    expect(written + readFileSync(logPath, 'utf8')).not.toContain(key)
    expect(readFileSync(logPath, 'utf8')).toContain('Accepted 1 of 1')
    expect(existsSync(join(root, 'data/catalogue/places/colombia/bogota.json'))).toBe(false)
  })

  it('loads a fixture env file and keeps a variable that is already set', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cartagena-env-'))
    const file = join(dir, '.env')
    writeFileSync(
      file,
      ['# SERPAPI_API_KEY=commented-out', '', "SERPAPI_API_KEY='from-file'", 'ALREADY_SET=from-file'].join('\n'),
    )
    const env = { ALREADY_SET: 'from-process' }

    loadEnvFile(file, env)

    expect(env.SERPAPI_API_KEY).toBe('from-file')
    expect(env.ALREADY_SET).toBe('from-process')
    expect(JSON.stringify(env)).not.toContain('commented-out')
  })

  it('refuses an item with no source URL, scrapes each URL once, and names the issues the run closes', () => {
    const items = [{ id: 'coffee' }, { id: 'water' }]
    const quotes = [
      { itemId: 'coffee', sourceUrl: 'https://example.com/coffee' },
      { itemId: 'coffee', sourceUrl: 'https://example.com/coffee' },
    ]

    expect(itemsMissingSourceUrl(items, quotes)).toEqual(['water'])
    expect(sourceUrlsToScrape(quotes)).toEqual(['https://example.com/coffee'])
    expect(firecrawlInvocation(['scrape', 'https://example.com/coffee'], {})).toEqual({
      command: 'firecrawl',
      args: ['scrape', 'https://example.com/coffee'],
    })
    expect(closesLines([17, 10])).toEqual(['Closes #17', 'Closes #10'])
    expect(readRunArgs(['draft.json', '--closes', '12,16'])).toEqual({
      draftPath: 'draft.json',
      closes: [12, 16],
      refresh: false,
      skipSerp: false,
    })
    expect(readRunArgs(['draft.json', '--refresh'])).toEqual({
      draftPath: 'draft.json',
      closes: [],
      refresh: true,
      skipSerp: false,
    })
    expect(readRunArgs(['draft.json', '--no-serp'])).toEqual({
      draftPath: 'draft.json',
      closes: [],
      refresh: false,
      skipSerp: true,
    })
  })

  it('finds the country from the catalogue when the draft names a published place', () => {
    const catalogue = {
      countries: [{ slug: 'peru', iso: 'PE', name: 'Peru', currency: 'PEN' }],
      places: [{ slug: 'lima', countrySlug: 'peru' }],
    }

    expect(resolveCountry(catalogue, { placeSlug: 'lima' }).iso).toBe('PE')
    expect(() => resolveCountry(catalogue, { placeSlug: 'cusco' })).toThrow('countrySlug')
  })
})

function cityRange(id: string, label: string, low: number, high: number, context?: string) {
  return {
    id,
    label,
    low,
    high,
    context: context ?? `A typical ${label.toLowerCase()} for a tourist in the city.`,
  }
}

function restoreEnv(name: 'SERPAPI_API_KEY' | 'FIRECRAWL_API_KEY', value: string | undefined) {
  if (value === undefined) delete process.env[name]
  else process.env[name] = value
}

describe('research fetch cache', () => {
  const now = Date.parse('2026-11-01T00:00:00Z')

  it('reuses a cached scrape until it expires', () => {
    const root = mkdtempSync(join(tmpdir(), 'research-cache-'))

    writeResearchCache(root, 'scrape', 'https://example.com/a', { markdown: 'COP 10' }, now)

    expect(readResearchCache(root, 'scrape', 'https://example.com/a', now + 1000)).toEqual({ markdown: 'COP 10' })
    expect(readResearchCache(root, 'scrape', 'https://example.com/b', now + 1000)).toBeNull()
    expect(readResearchCache(root, 'scrape', 'https://example.com/a', now + RESEARCH_CACHE_TTL_MS + 1)).toBeNull()
  })

  it('keeps a plain page and falls back to Firecrawl for a challenge, a PDF, or a failed fetch', async () => {
    const fare = `<html><head><title>Fares</title></head><body><p>${'The bus fare is '.repeat(20)} COP 4000.</p></body></html>`
    expect(plainScrapeFromResponse({ url: 'https://example.com/fares', status: 200, contentType: 'text/html', body: fare })?.markdown).toContain(
      'COP 4000',
    )
    expect(
      plainScrapeFromResponse({
        url: 'https://example.com/wall',
        status: 200,
        contentType: 'text/html',
        body: `<html><title>Just a moment</title><body>${'Please wait '.repeat(40)}</body></html>`,
      }),
    ).toBeNull()
    expect(
      plainScrapeFromResponse({
        url: 'https://example.com/fare.pdf',
        status: 200,
        contentType: 'application/pdf',
        body: `%PDF ${'fare 4000 '.repeat(40)}`,
      }),
    ).toBeNull()

    const root = mkdtempSync(join(tmpdir(), 'research-fetch-'))
    let scraped = 0
    const firecrawlScrape = () => {
      scraped += 1
      return { markdown: 'Firecrawl kept the fare at COP 4000 on a long enough line for the quote.' }
    }
    const htmlResponse = (body: string, contentType = 'text/html') => ({
      status: 200,
      headers: { get: () => contentType },
      text: async () => body,
    })

    const kept = await fetchSource('https://example.com/fares', {
      root,
      now,
      fetchImpl: async () => htmlResponse(fare),
      firecrawlScrape,
    })
    expect(scraped).toBe(0)
    expect(kept.markdown).toContain('COP 4000')

    const cached = await fetchSource('https://example.com/fares', {
      root,
      now: now + 1,
      fetchImpl: async () => {
        throw new Error('should reuse the cache')
      },
      firecrawlScrape,
    })
    expect(cached.markdown).toContain('COP 4000')
    expect(scraped).toBe(0)

    const fallback = await fetchSource('https://example.com/wall', {
      root,
      now,
      fetchImpl: async () => htmlResponse('<html><title>Just a moment</title><body>Enable JavaScript</body></html>'),
      firecrawlScrape,
    })
    expect(scraped).toBe(1)
    expect(fallback.markdown).toContain('Firecrawl kept the fare')

    await expect(
      fetchSource('https://example.com/down', {
        root,
        now,
        fetchImpl: async () => {
          throw new Error('offline')
        },
        firecrawlScrape: () => {
          throw new Error('firecrawl down')
        },
      }),
    ).rejects.toThrow('firecrawl down')
    expect(readResearchCache(root, 'scrape', 'https://example.com/down', now)).toBeNull()
  })

  it('reuses a cached search payload and skips the load', async () => {
    const root = mkdtempSync(join(tmpdir(), 'research-serp-'))
    let loads = 0
    const load = async () => {
      loads += 1
      return { answer_box: { snippet: 'COP 14000' } }
    }

    const first = await cachedSerpPayload('co\ncoffee', load, { root, now })
    const second = await cachedSerpPayload('co\ncoffee', load, { root, now: now + 1 })

    expect(second).toEqual(first)
    expect(loads).toBe(1)
  })

  it('gathers a country once and quotes later cities from the cached pages', async () => {
    const root = mkdtempSync(join(tmpdir(), 'research-country-'))
    const country = { slug: 'peru', name: 'Peru', iso: 'PE', currency: 'PEN' }
    let searches = 0
    const search = async () => {
      searches += 1
      return {
        data: {
          web: [
            { url: 'https://example.com/peru', title: 'Peru prices', description: 'Coffee and lunch' },
            { link: 'https://example.com/peru', title: 'duplicate' },
          ],
        },
      }
    }
    const fetchPage = async () => ({ markdown: 'A coffee in Lima is PEN 9 to 15. '.repeat(8), metadata: { title: 'Peru prices' } })

    const first = await gatherCountrySources({ root, country, now, search, fetchPage })
    const second = await gatherCountrySources({
      root,
      country,
      now: now + 1,
      search: async () => {
        throw new Error('should reuse the country bundle')
      },
      fetchPage: async () => {
        throw new Error('should reuse the country bundle')
      },
    })

    expect(searches).toBe(1)
    expect(first.cached).toBe(false)
    expect(second.cached).toBe(true)
    expect(second.bundle.pages).toHaveLength(1)
    expect(second.bundle.pages[0].markdown).toContain('PEN 9 to 15')
    expect(countrySourceQuery('Peru', 'PEN')).toBe(
      'Peru tourist prices in PEN for coffee, lunch, beer, water, a taxi, and transit',
    )
    expect(searchResultPages({ web: [{ url: 'https://example.com/one', title: 'One' }] })).toEqual([
      { url: 'https://example.com/one', title: 'One', description: '' },
    ])
    const manifest = JSON.parse(readFileSync(join(root, 'research/sources/peru.json'), 'utf8'))
    expect(manifest.sources[0].url).toBe('https://example.com/peru')
    expect(JSON.stringify(manifest)).not.toContain('PEN 9 to 15')
    expect(readCountryArgs(['peru', '--refresh'])).toEqual({ countrySlug: 'peru', refresh: true })

    writeCountrySources({
      root,
      countrySlug: 'peru',
      query: 'old',
      pages: [{ title: 'Old', url: 'https://example.com/old', description: '', markdown: 'old' }],
      now: now - RESEARCH_CACHE_TTL_MS - 1,
    })
    expect(readCountryBundle(root, 'peru', now)).toBeNull()
  })
})
