import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadCatalogue, renderPlacePage, repoRoot } from './render-guides.mjs'

export function comparisonSentences(countrySlug, placeSlug) {
  const catalogue = loadCatalogue(repoRoot)
  const country = catalogue.countries.find((entry) => entry.slug === countrySlug)
  const place = catalogue.places.find((entry) => entry.countrySlug === countrySlug && entry.slug === placeSlug)
  if (!country || !place) return []
  const siblings = catalogue.places
    .filter((entry) => entry.countrySlug === countrySlug && entry.slug !== placeSlug)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
  const html = renderPlacePage({
    place,
    country,
    siblings,
    siteUrl: 'https://costthere.com',
    stylesheetHref: '/src/index.css',
    converterTags: '',
  })
  return visibleComparison(html)
}

function visibleComparison(html) {
  const section = html.match(/<section aria-label="Comparison">([\s\S]*?)<\/section>/)
  if (!section) return []
  return [...section[1].matchAll(/<p class="guide-note">([\s\S]*?)<\/p>/g)].map((match) =>
    decodeHtml(match[1].replace(/<[^>]+>/g, '')),
  )
}

function decodeHtml(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
}

export function loadEnvFile(filePath, env = process.env) {
  if (!fs.existsSync(filePath)) return
  const text = fs.readFileSync(filePath, 'utf8')
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) continue
    const key = trimmed.slice(0, eq).trim()
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue
    if (env[key] !== undefined) continue
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1)
    }
    env[key] = value
  }
}

export function itemsMissingSourceUrl(items, quotes) {
  return items
    .filter((item) => !quotes.some((quote) => quote.itemId === item.id && quote.sourceUrl?.trim()))
    .map((item) => item.id)
}

export function sourceUrlsToScrape(quotes) {
  const urls = []
  for (const quote of quotes) {
    const url = quote.sourceUrl?.trim()
    if (!url || urls.includes(url)) continue
    urls.push(url)
  }
  return urls
}

export function serpQuery(placeName, countryName, currency, itemLabel) {
  return `how much does a ${itemLabel} cost in ${placeName} ${countryName} in ${currency}`
}

export function firecrawlSearchQuery(placeName, currency) {
  return `${placeName} prices in ${currency} for coffee, lunch, beer, water, a short taxi, transit, and dinner`
}

export function firecrawlInvocation(args, env = process.env) {
  const command = env.FIRECRAWL_BIN?.trim() || 'firecrawl'
  return { command, args }
}

export function closesLines(issueNumbers) {
  return issueNumbers.filter((number) => Number.isInteger(number) && number > 0).map((number) => `Closes #${number}`)
}

export function resolveCountry(catalogue, { countrySlug, placeSlug }) {
  if (countrySlug) {
    const country = catalogue.countries.find((entry) => entry.slug === countrySlug)
    if (!country) throw new Error(`No country ${countrySlug}`)
    return country
  }
  const place = catalogue.places.find((entry) => entry.slug === placeSlug)
  if (!place) throw new Error(`${placeSlug} is not in the catalogue. The draft needs a countrySlug.`)
  const country = catalogue.countries.find((entry) => entry.slug === place.countrySlug)
  if (!country) throw new Error(`${placeSlug} is not in a known country`)
  return country
}

export function publishPlaceRun({ root, countrySlug, logPath, env, catalogue, log }) {
  requireSerpApiKey(env)
  writePlace(root, countrySlug, catalogue)
  appendRunLog(logPath, log)
}

function requireSerpApiKey(env) {
  if (!env.SERPAPI_API_KEY?.trim()) {
    throw new Error('SERPAPI_API_KEY is unset. The run stops before any catalogue write.')
  }
}

export function writePlace(root, countrySlug, catalogue) {
  const file = path.join(root, 'data/catalogue/places', countrySlug, `${catalogue.slug}.json`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(catalogue, null, 2)}\n`)
}

export function appendRunLog(logPath, entry) {
  fs.mkdirSync(path.dirname(logPath), { recursive: true })
  const text = entry.endsWith('\n') ? entry : `${entry}\n`
  if (!fs.existsSync(logPath) || fs.readFileSync(logPath, 'utf8').length === 0) {
    fs.writeFileSync(logPath, text)
    return
  }
  const existing = fs.readFileSync(logPath, 'utf8')
  const separator = existing.endsWith('\n\n') ? '' : existing.endsWith('\n') ? '\n' : '\n\n'
  fs.appendFileSync(logPath, `${separator}${text}`)
}

function firecrawl(args) {
  const { command, args: firecrawlArgs } = firecrawlInvocation(args)
  const result = spawnSync(command, firecrawlArgs, {
    cwd: repoRoot,
    encoding: 'utf8',
  })
  if (result.error || result.status !== 0) {
    throw new Error(`Firecrawl failed (${command}). Install the firecrawl binary once and leave it on PATH.`)
  }
  try {
    return JSON.parse(result.stdout)
  } catch {
    throw new Error('Firecrawl did not return JSON')
  }
}

function searchSources(query, countryIso) {
  return firecrawl(['search', query, '--limit', '5', '--country', countryIso, '--json'])
}

function scrapeSource(url) {
  return firecrawl(['scrape', url, '--format', 'markdown', '--only-main-content', '--json'])
}

async function serpGet(params) {
  const url = new URL('https://serpapi.com/search.json')
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value)
  const response = await fetch(url)
  if (!response.ok) throw new Error(`SerpAPI search failed (${response.status})`)
  return response.json()
}

async function serpApiSearch(query, key, countryIso) {
  const payload = await serpGet({
    engine: 'google',
    q: query,
    hl: 'en',
    gl: countryIso.toLowerCase(),
    json_restrictor: 'answer_box,ai_overview',
    api_key: key,
  })
  const overview = payload.ai_overview
  if (overview?.page_token && !Array.isArray(overview.text_blocks)) {
    const resolved = await serpGet({
      engine: 'google_ai_overview',
      page_token: overview.page_token,
      api_key: key,
    })
    return {
      answer_box: payload.answer_box,
      ai_overview: resolved.ai_overview ?? resolved,
    }
  }
  return { answer_box: payload.answer_box, ai_overview: payload.ai_overview }
}

async function loadResearch() {
  const { createServer } = await import('vite')
  const server = await createServer({
    root: repoRoot,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'error',
  })
  const run = await server.ssrLoadModule('/src/features/research/run.ts')
  const parse = await server.ssrLoadModule('/src/features/research/parse.ts')
  const quoted = await server.ssrLoadModule('/src/features/research/quoted-prices.ts')
  return { server, run, parse, quoted }
}

export function readRunArgs(argv) {
  let draftPath
  const closes = []
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--closes') {
      const value = argv[index + 1] ?? ''
      index += 1
      for (const part of value.split(',')) {
        const number = Number(part.trim())
        if (Number.isInteger(number) && number > 0) closes.push(number)
      }
      continue
    }
    if (!arg.startsWith('--')) draftPath = arg
  }
  return { draftPath, closes }
}

async function main() {
  loadEnvFile(path.join(repoRoot, '.env'))
  try {
    requireSerpApiKey(process.env)
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'SERPAPI_API_KEY is unset')
    process.exit(1)
  }

  const { draftPath, closes } = readRunArgs(process.argv.slice(2))
  if (!draftPath) {
    console.error('Pass the drafted place. The run asks the city question and does not call a model API.')
    process.exit(1)
  }

  const draft = JSON.parse(fs.readFileSync(draftPath, 'utf8'))
  if (!draft.place || !Array.isArray(draft.quotes)) {
    throw new Error('The draft needs a place and a quoted line for each item.')
  }
  const missingUrls = itemsMissingSourceUrl(draft.place.items, draft.quotes)
  if (missingUrls.length > 0) {
    throw new Error(`These items have no source URL: ${missingUrls.join(', ')}. A range without a URL is not checked.`)
  }

  const catalogue = loadCatalogue(repoRoot)
  const country = resolveCountry(catalogue, {
    countrySlug: draft.countrySlug,
    placeSlug: draft.place.slug,
  })
  const currentPath = path.join(repoRoot, 'data/catalogue/places', country.slug, `${draft.place.slug}.json`)
  const current = fs.existsSync(currentPath) ? JSON.parse(fs.readFileSync(currentPath, 'utf8')) : { items: [] }
  const loaded = await loadResearch()
  try {
    const found = searchSources(firecrawlSearchQuery(draft.place.name, country.currency), country.iso)
    if (!found || typeof found !== 'object') throw new Error('Firecrawl search did not return sources')
    const scrapes = new Map()
    for (const url of sourceUrlsToScrape(draft.quotes)) scrapes.set(url, scrapeSource(url))
    const quotes = draft.quotes.map((quote) => loaded.parse.reFetchedQuote(scrapes.get(quote.sourceUrl), quote))
    const searchPrices = []
    for (const item of draft.place.items) {
      const payload = await serpApiSearch(
        serpQuery(draft.place.name, country.name, country.currency, item.label),
        process.env.SERPAPI_API_KEY,
        country.iso,
      )
      const prices = loaded.parse.searchPricesFromPayload(payload)
      searchPrices.push({ itemId: item.id, ...prices })
    }
    const result = loaded.run.placeRun({
      place: draft.place,
      quotes,
      searchPrices,
      currentPlace: { answer: current.answer, items: current.items ?? [] },
      comparison: comparisonSentences(country.slug, draft.place.slug),
      brief: draft.brief,
    })
    const missing = loaded.quoted.amountsMissingFromQuotedLines(draft.place.items, result.catalogue.items, draft.quotes)
    if (missing.length > 0) {
      const listed = missing.map((entry) => `${entry.itemId} ${entry.amount}`).join(', ')
      throw new Error(`Quoted lines do not contain these prices: ${listed}`)
    }
    publishPlaceRun({
      root: repoRoot,
      countrySlug: country.slug,
      logPath: path.join(repoRoot, 'research', 'run-log.md'),
      env: process.env,
      catalogue: result.catalogue,
      log: result.log,
    })
    const closing = closesLines(closes)
    process.stdout.write(closing.length > 0 ? `${result.description}\n${closing.join('\n')}\n` : `${result.description}\n`)
  } finally {
    await loaded.server.close()
  }
}

function invokedDirectly() {
  const entry = process.argv[1]
  if (!entry) return false
  return import.meta.url === pathToFileURL(entry).href
}

if (invokedDirectly()) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : 'Place run failed'
    const key = process.env.SERPAPI_API_KEY
    console.error(key ? message.replaceAll(key, '[redacted]') : message)
    process.exit(1)
  })
}
