import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadCatalogue, renderPlacePage, repoRoot } from './render-guides.mjs'

export function cartagenaComparisonSentences() {
  const catalogue = loadCatalogue(repoRoot)
  const country = catalogue.countries.find((entry) => entry.slug === 'colombia')
  const place = catalogue.places.find((entry) => entry.countrySlug === 'colombia' && entry.slug === 'cartagena')
  if (!country || !place) throw new Error('Cartagena is missing from the catalogue')
  const siblings = catalogue.places
    .filter((entry) => entry.countrySlug === 'colombia' && entry.slug !== 'cartagena')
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

export function publishCartagenaRun({ root, logPath, env, catalogue, log }) {
  requireSerpApiKey(env)
  writeCartagenaPlace(root, catalogue)
  appendRunLog(logPath, log)
}

function requireSerpApiKey(env) {
  if (!env.SERPAPI_API_KEY?.trim()) {
    throw new Error('SERPAPI_API_KEY is unset. The Cartagena run stops before any catalogue write.')
  }
}

export function writeCartagenaPlace(root, catalogue) {
  const file = path.join(root, 'data/catalogue/places/colombia/cartagena.json')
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
  const result = spawnSync('npx', ['-y', 'firecrawl-cli@latest', ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
  })
  if (result.error || result.status !== 0) {
    throw new Error('Firecrawl CLI failed')
  }
  try {
    return JSON.parse(result.stdout)
  } catch {
    throw new Error('Firecrawl CLI did not return JSON')
  }
}

function searchSources(query) {
  return firecrawl(['search', query, '--limit', '5', '--country', 'CO', '--json'])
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

async function serpApiSearch(query, key) {
  const payload = await serpGet({
    engine: 'google',
    q: query,
    hl: 'en',
    gl: 'co',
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
  return { server, run, parse }
}

async function main() {
  loadEnvFile(path.join(repoRoot, '.env'))
  try {
    requireSerpApiKey(process.env)
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'SERPAPI_API_KEY is unset')
    process.exit(1)
  }

  const draftPath = process.argv[2]
  if (!draftPath) {
    console.error('Pass the drafted Cartagena place. The run asks the city question and does not call a model API.')
    process.exit(1)
  }

  const draft = JSON.parse(fs.readFileSync(draftPath, 'utf8'))
  if (!draft.place || !Array.isArray(draft.quotes)) {
    throw new Error('The draft needs a place and a quoted line for each item.')
  }
  const current = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'data/catalogue/places/colombia/cartagena.json'), 'utf8'),
  )
  const loaded = await loadResearch()
  try {
    const found = searchSources(
      'Cartagena prices in COP for coffee, lunch, beer, water, a short taxi, transit, and dinner',
    )
    if (!found || typeof found !== 'object') throw new Error('Firecrawl search did not return sources')
    const scrapes = new Map()
    const quotes = draft.quotes.map((quote) => {
      if (!scrapes.has(quote.sourceUrl)) scrapes.set(quote.sourceUrl, scrapeSource(quote.sourceUrl))
      return loaded.parse.reFetchedQuote(scrapes.get(quote.sourceUrl), quote)
    })
    const searchPrices = []
    for (const item of draft.place.items) {
      const payload = await serpApiSearch(
        `how much does a ${item.label} cost in Cartagena Colombia in COP`,
        process.env.SERPAPI_API_KEY,
      )
      const prices = loaded.parse.searchPricesFromPayload(payload)
      searchPrices.push({ itemId: item.id, ...prices })
    }
    const result = loaded.run.cartagenaRun({
      place: draft.place,
      quotes,
      searchPrices,
      currentPlace: { answer: current.answer, items: current.items },
      comparison: cartagenaComparisonSentences(),
      brief: draft.brief,
    })
    publishCartagenaRun({
      root: repoRoot,
      logPath: path.join(repoRoot, 'research', 'run-log.md'),
      env: process.env,
      catalogue: result.catalogue,
      log: result.log,
    })
    process.stdout.write(`${result.description}\n`)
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
    const message = error instanceof Error ? error.message : 'Cartagena run failed'
    const key = process.env.SERPAPI_API_KEY
    console.error(key ? message.replaceAll(key, '[redacted]') : message)
    process.exit(1)
  })
}
