import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadCatalogue, renderPlacePage, repoRoot } from './render-guides.mjs'
import { checkFact, factLog, mergePlace } from './place-merge.mjs'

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
    .replaceAll('&nbsp;', ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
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

export function countrySourceQuery(countryName, currency) {
  return `${countryName} tourist prices in ${currency} for coffee, lunch, beer, water, a taxi, and transit`
}

export const RESEARCH_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000

const PLAIN_FETCH_HEADERS = {
  'user-agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
}

const UNUSABLE_PAGE = /just a moment|cf-browser-verification|cf-challenge|attention required|enable javascript|g-recaptcha|hcaptcha|pardon our interruption/i

export function researchCachePath(root, kind, key) {
  const name = createHash('sha256').update(key).digest('hex')
  return path.join(root, '.cache', 'research', kind, `${name}.json`)
}

export function readResearchCache(root, kind, key, now = Date.now()) {
  const file = researchCachePath(root, kind, key)
  if (!fs.existsSync(file)) return null
  try {
    const stored = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (stored.key !== key || typeof stored.expiresAt !== 'number' || stored.expiresAt <= now) return null
    return stored.body
  } catch {
    return null
  }
}

export function writeResearchCache(root, kind, key, body, now = Date.now()) {
  const file = researchCachePath(root, kind, key)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(
    file,
    `${JSON.stringify({ key, fetchedAt: new Date(now).toISOString(), expiresAt: now + RESEARCH_CACHE_TTL_MS, body })}\n`,
  )
}

export function htmlToText(html) {
  const stripped = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<(?:br|p|div|li|tr|h[1-6]|blockquote)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
  return decodeHtml(stripped)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

export function plainScrapeFromResponse({ url, status, contentType = '', body = '' }) {
  if (status !== 200) return null
  const type = contentType.toLowerCase()
  if (type.includes('pdf') || body.startsWith('%PDF')) return null
  if (type && !type.includes('html') && !type.includes('text') && !type.includes('xml')) return null
  const markdown = type.includes('html') || body.includes('<') ? htmlToText(body) : body.trim()
  if (markdown.length < 200 || !/\d/.test(markdown)) return null
  if (UNUSABLE_PAGE.test(markdown) && markdown.length < 1500) return null
  const title = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
  return {
    markdown,
    metadata: { title: title ? htmlToText(title) : '', sourceURL: url, url },
  }
}

export async function plainFetch(url, fetchImpl = fetch) {
  try {
    const response = await fetchImpl(url, {
      headers: PLAIN_FETCH_HEADERS,
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    })
    return plainScrapeFromResponse({
      url,
      status: response.status,
      contentType: response.headers.get('content-type') ?? '',
      body: await response.text(),
    })
  } catch {
    return null
  }
}

export function markdownFromScrape(scrape) {
  if (typeof scrape === 'string') return scrape
  return scrape?.markdown ?? scrape?.data?.markdown ?? ''
}

export async function fetchSource(url, options = {}) {
  const root = options.root ?? repoRoot
  const now = options.now ?? Date.now()
  if (!options.refresh) {
    const cached = readResearchCache(root, 'scrape', url, now)
    if (cached) return cached
  }
  const plain = await plainFetch(url, options.fetchImpl ?? fetch)
  const body = plain ?? (options.firecrawlScrape ?? scrapeSource)(url)
  writeResearchCache(root, 'scrape', url, body, now)
  return body
}

export function serpCacheId(query, countryIso) {
  return `${countryIso.toLowerCase()}\n${query}`
}

export async function cachedSerpPayload(cacheId, load, { root = repoRoot, now = Date.now(), refresh = false } = {}) {
  if (!refresh) {
    const cached = readResearchCache(root, 'serp', cacheId, now)
    if (cached) return cached
  }
  const body = await load()
  writeResearchCache(root, 'serp', cacheId, body, now)
  return body
}

export function searchResultPages(payload) {
  const lists = []
  if (Array.isArray(payload)) lists.push(payload)
  for (const candidate of [payload?.web, payload?.results, payload?.data, payload?.data?.web, payload?.data?.results]) {
    if (Array.isArray(candidate)) lists.push(candidate)
  }
  const pages = []
  const seen = new Set()
  for (const list of lists) {
    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue
      const url = String(entry.url ?? entry.link ?? '').trim()
      if (!url || seen.has(url)) continue
      seen.add(url)
      pages.push({
        url,
        title: String(entry.title ?? entry.name ?? '').trim(),
        description: String(entry.description ?? entry.snippet ?? '').trim(),
      })
    }
  }
  return pages
}

export function countryManifestPath(root, countrySlug) {
  return path.join(root, 'research', 'sources', `${countrySlug}.json`)
}

export function countryBundlePath(root, countrySlug) {
  return path.join(root, '.cache', 'research', 'sources', `${countrySlug}.json`)
}

export function readCountryBundle(root, countrySlug, now = Date.now()) {
  const file = countryBundlePath(root, countrySlug)
  if (!fs.existsSync(file)) return null
  try {
    const stored = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (stored.countrySlug !== countrySlug || typeof stored.expiresAt !== 'number' || stored.expiresAt <= now) return null
    if (!Array.isArray(stored.pages)) return null
    return stored
  } catch {
    return null
  }
}

export function writeCountrySources({ root, countrySlug, query, pages, now = Date.now() }) {
  const sources = pages.map((page) => ({
    title: page.title,
    url: page.url,
    description: page.description ?? '',
  }))
  const manifest = { countrySlug, query, fetchedAt: new Date(now).toISOString(), sources }
  const bundle = {
    ...manifest,
    expiresAt: now + RESEARCH_CACHE_TTL_MS,
    pages: pages.map((page) => ({
      title: page.title,
      url: page.url,
      description: page.description ?? '',
      markdown: page.markdown ?? '',
    })),
  }
  const manifestFile = countryManifestPath(root, countrySlug)
  const bundleFile = countryBundlePath(root, countrySlug)
  fs.mkdirSync(path.dirname(manifestFile), { recursive: true })
  fs.mkdirSync(path.dirname(bundleFile), { recursive: true })
  fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`)
  fs.writeFileSync(bundleFile, `${JSON.stringify(bundle)}\n`)
  return { manifest, bundle }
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

export function publishPlaceRun({ root, countrySlug, logPath, env, catalogue, log, skipSerp = false }) {
  if (!skipSerp) requireSerpApiKey(env)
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
    maxBuffer: 10 * 1024 * 1024,
  })
  if (result.error || result.status !== 0) {
    const detail = (result.stderr || result.error?.message || 'no error output').replace(/\s+/g, ' ').slice(0, 400)
    throw new Error(`Firecrawl failed (${command} ${firecrawlArgs.join(' ')}): ${detail}`)
  }
  try {
    return JSON.parse(result.stdout)
  } catch {
    throw new Error('Firecrawl did not return JSON')
  }
}

export function firecrawlSearch(query, countryIso, limit = 8) {
  return firecrawl([
    'search',
    query,
    '--limit',
    String(limit),
    '--country',
    countryIso,
    '--sources',
    'web',
    '--no-domain-tools',
    '--json',
  ])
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
  let refresh = false
  let skipSerp = false
  const closes = []
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--refresh') {
      refresh = true
      continue
    }
    if (arg === '--no-serp') {
      skipSerp = true
      continue
    }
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
  return { draftPath, closes, refresh, skipSerp }
}

const SKIPPED_SERP_NOTE = 'Search check skipped. SerpAPI was not called.'

async function main() {
  loadEnvFile(path.join(repoRoot, '.env'))
  const { draftPath, closes, refresh, skipSerp } = readRunArgs(process.argv.slice(2))
  if (!skipSerp) {
    try {
      requireSerpApiKey(process.env)
    } catch (error) {
      console.error(error instanceof Error ? error.message : 'SERPAPI_API_KEY is unset')
      process.exit(1)
    }
  }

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
    const scrapes = new Map()
    const drafts = Array.isArray(draft.facts) ? draft.facts : []
    for (const url of sourceUrlsToScrape([...draft.quotes, ...drafts])) {
      scrapes.set(url, await fetchSource(url, { root: repoRoot, refresh }))
    }
    const quotes = draft.quotes.map((quote) => loaded.parse.reFetchedQuote(scrapes.get(quote.sourceUrl), quote))
    const searchPrices = []
    for (const item of draft.place.items) {
      if (skipSerp) {
        searchPrices.push({ itemId: item.id, featuredSnippet: 'no price', aiOverview: 'no price' })
        continue
      }
      const query = serpQuery(draft.place.name, country.name, country.currency, item.label)
      const payload = await cachedSerpPayload(
        serpCacheId(query, country.iso),
        () => serpApiSearch(query, process.env.SERPAPI_API_KEY, country.iso),
        { root: repoRoot, refresh },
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
      checkedOn: new Date().toISOString().slice(0, 10),
      searchChecked: !skipSerp,
    })
    const missing = loaded.quoted.amountsMissingFromQuotedLines(draft.place.items, result.catalogue.items, draft.quotes)
    if (missing.length > 0) {
      const listed = missing.map((entry) => `${entry.itemId} ${entry.amount}`).join(', ')
      throw new Error(`Quoted lines do not contain these prices: ${listed}`)
    }
    const checkedOn = new Date().toISOString().slice(0, 10)
    const factResults = drafts.map((fact) => {
      const scrape = scrapes.get(fact.sourceUrl)
      const markdown = typeof scrape === 'string' ? scrape : (scrape?.markdown ?? scrape?.data?.markdown ?? '')
      return { fact, result: checkFact(fact, markdown, checkedOn) }
    })
    const facts = factResults.filter(({ result }) => result.accepted).map(({ result }) => result.fact)
    if (facts.length > 0) {
      result.catalogue.facts = facts
      result.catalogue.sources = [...result.catalogue.sources, ...facts.map((fact) => fact.source)]
    }
    const factNotes = factResults.map(({ fact, result: checked }) => factLog(fact, checked))
    const factSummary = drafts.length > 0 ? [`Facts accepted ${facts.length} of ${drafts.length}.`, ...factNotes] : []
    const withFacts = (text) => [text, ...factSummary].join('\n\n')
    const description = withFacts(skipSerp ? `${result.description}\n\n${SKIPPED_SERP_NOTE}` : result.description)
    const log = withFacts(skipSerp ? `${result.log}\n\n${SKIPPED_SERP_NOTE}` : result.log)
    publishPlaceRun({
      root: repoRoot,
      countrySlug: country.slug,
      logPath: path.join(repoRoot, 'research', 'run-log.md'),
      env: process.env,
      catalogue: mergePlace(fs.existsSync(currentPath) ? current : null, result.catalogue),
      log,
      skipSerp,
    })
    const closing = closesLines(closes)
    process.stdout.write(closing.length > 0 ? `${description}\n${closing.join('\n')}\n` : `${description}\n`)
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
