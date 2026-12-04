// Search Console snapshot: what Google shows of the site, as rows in the repo.
//
//   GSC_SERVICE_ACCOUNT='{...key json...}' node scripts/search-console.mjs [--site sc-domain:costthere.com] [--no-inspect]
//
// Writes research/search-console/<end date>.json (every row the API returns)
// and <end date>.md (a digest to read first). The weekly workflow in
// .github/workflows/search-console.yml runs it and commits both files, so a
// session reads Search Console from the repo and never holds the key.
// Setup: docs/search-console.md.
//
// Uses only Node built-ins, so CI can run it without npm ci.
import { sign } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const API = 'https://searchconsole.googleapis.com'
const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly'
const ROW_LIMIT = 25000
const DAY_MS = 86_400_000

export function isoDate(date) {
  return date.toISOString().slice(0, 10)
}

// Google reports in Pacific time and revises the last two days or so, so the
// window ends yesterday and the digest says the newest days are provisional.
export function dateWindows(today = new Date(), days = 28) {
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - DAY_MS)
  const start = new Date(end.getTime() - (days - 1) * DAY_MS)
  const previousEnd = new Date(start.getTime() - DAY_MS)
  const previousStart = new Date(previousEnd.getTime() - (days - 1) * DAY_MS)
  const trendStart = new Date(end.getTime() - 89 * DAY_MS)
  return {
    current: { start: isoDate(start), end: isoDate(end) },
    previous: { start: isoDate(previousStart), end: isoDate(previousEnd) },
    trend: { start: isoDate(trendStart), end: isoDate(end) },
  }
}

export function serviceAccountAssertion(account, now = Math.floor(Date.now() / 1000)) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: account.client_email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  })}`
  const signature = sign('sha256', Buffer.from(unsigned), account.private_key).toString('base64url')
  return `${unsigned}.${signature}`
}

// sc-domain:costthere.com and https://costthere.com/ both serve https://costthere.com.
export function siteOrigin(site) {
  if (site.startsWith('sc-domain:')) return `https://${site.slice('sc-domain:'.length)}`
  return new URL(site).origin
}

export function sitemapUrls(xml) {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((match) => match[1])
}

const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places

// One API row ({ keys, clicks, impressions, ctr, position }) as a flat record.
export function flattenRow(row, dimensions) {
  const record = {}
  dimensions.forEach((dimension, index) => {
    record[dimension] = row.keys[index]
  })
  record.clicks = row.clicks
  record.impressions = row.impressions
  record.ctr = round(row.ctr, 4)
  record.position = round(row.position, 1)
  return record
}

function readServiceAccount(env) {
  if (env.GSC_SERVICE_ACCOUNT) return JSON.parse(env.GSC_SERVICE_ACCOUNT)
  if (env.GOOGLE_APPLICATION_CREDENTIALS) return JSON.parse(fs.readFileSync(env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'))
  throw new Error('Set GSC_SERVICE_ACCOUNT to the service account key JSON (see docs/search-console.md).')
}

async function accessToken(account) {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: serviceAccountAssertion(account),
    }),
  })
  if (!response.ok) throw new Error(`Token request failed: ${response.status} ${await response.text()}`)
  return (await response.json()).access_token
}

function client(token) {
  return async function call(method, url, body) {
    const response = await fetch(url, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (!response.ok) throw new Error(`${method} ${url} failed: ${response.status} ${await response.text()}`)
    return response.json()
  }
}

async function chooseSite(call, requested) {
  if (requested) return requested
  const { siteEntry = [] } = await call('GET', `${API}/webmasters/v3/sites`)
  const usable = siteEntry.filter((entry) => entry.permissionLevel !== 'siteUnverifiedUser').map((entry) => entry.siteUrl)
  const domain = usable.filter((site) => site.startsWith('sc-domain:'))
  if (domain.length === 1) return domain[0]
  if (usable.length === 1) return usable[0]
  throw new Error(
    usable.length
      ? `The key can read several properties; pass --site. ${usable.join(', ')}`
      : 'The service account cannot read any property. Add its email in Search Console, Settings, Users and permissions.',
  )
}

async function searchAnalytics(call, site, { start, end }, dimensions) {
  const url = `${API}/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`
  const rows = []
  for (let startRow = 0; ; startRow += ROW_LIMIT) {
    const page = await call('POST', url, {
      startDate: start,
      endDate: end,
      dimensions,
      type: 'web',
      dataState: 'all',
      rowLimit: ROW_LIMIT,
      startRow,
    })
    rows.push(...(page.rows ?? []).map((row) => flattenRow({ keys: [], ...row }, dimensions)))
    if ((page.rows ?? []).length < ROW_LIMIT) return rows
  }
}

async function inspect(call, site, url) {
  try {
    const { inspectionResult } = await call('POST', `${API}/v1/urlInspection/index:inspect`, {
      inspectionUrl: url,
      siteUrl: site,
      languageCode: 'en-GB',
    })
    const status = inspectionResult.indexStatusResult ?? {}
    return {
      url,
      verdict: status.verdict ?? null,
      coverageState: status.coverageState ?? null,
      lastCrawlTime: status.lastCrawlTime ?? null,
      crawledAs: status.crawledAs ?? null,
      googleCanonical: status.googleCanonical ?? null,
      userCanonical: status.userCanonical ?? null,
    }
  } catch (error) {
    return { url, error: String(error.message).slice(0, 300) }
  }
}

export async function pullSnapshot({ env = process.env, site: requestedSite, inspectUrls = true, today = new Date() } = {}) {
  const call = client(await accessToken(readServiceAccount(env)))
  const site = await chooseSite(call, requestedSite ?? env.GSC_SITE)
  const windows = dateWindows(today)

  const [totals, previousTotals, daily, pages, previousPages, queries, countries, devices] = await Promise.all([
    searchAnalytics(call, site, windows.current, []),
    searchAnalytics(call, site, windows.previous, []),
    searchAnalytics(call, site, windows.trend, ['date']),
    searchAnalytics(call, site, windows.current, ['page']),
    searchAnalytics(call, site, windows.previous, ['page']),
    searchAnalytics(call, site, windows.current, ['query', 'page']),
    searchAnalytics(call, site, windows.current, ['country']),
    searchAnalytics(call, site, windows.current, ['device']),
  ])
  const { sitemap: sitemaps = [] } = await call('GET', `${API}/webmasters/v3/sites/${encodeURIComponent(site)}/sitemaps`)

  let inspection = []
  if (inspectUrls) {
    const response = await fetch(`${siteOrigin(site)}/sitemap.xml`)
    const urls = response.ok ? sitemapUrls(await response.text()) : []
    // 2,000 inspections a day and 600 a minute per property; the site is far below both.
    for (const url of urls) inspection.push(await inspect(call, site, url))
  }

  return {
    site,
    pulledAt: new Date().toISOString(),
    windows,
    totals: totals[0] ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 },
    previousTotals: previousTotals[0] ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 },
    daily,
    pages,
    previousPages,
    queries,
    countries,
    devices,
    sitemaps,
    inspection,
  }
}

// ---- Digest ----

const cell = (value) => String(value ?? '').replace(/\|/g, '\\|')
const percent = (ctr) => `${round(ctr * 100, 1)}%`

function table(headings, rows) {
  if (!rows.length) return '_None._\n'
  return [
    `| ${headings.join(' | ')} |`,
    `|${headings.map(() => '---').join('|')}|`,
    ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`),
  ].join('\n') + '\n'
}

function pagePath(url, origin) {
  return url.startsWith(origin) ? url.slice(origin.length) || '/' : url
}

export function digest(snapshot) {
  const origin = siteOrigin(snapshot.site)
  const { current, previous } = snapshot.windows
  const t = snapshot.totals
  const p = snapshot.previousTotals
  const out = []

  out.push(`# Search Console, ${current.start} to ${current.end}\n`)
  out.push(
    `${snapshot.site}, web search, pulled ${snapshot.pulledAt.slice(0, 10)}. The last two days are provisional. ` +
      `Query rows leave out anonymised queries, so their clicks can sum to less than the page totals.\n`,
  )
  out.push(
    table(
      ['', `${current.start} to ${current.end}`, `${previous.start} to ${previous.end}`],
      [
        ['Clicks', t.clicks, p.clicks],
        ['Impressions', t.impressions, p.impressions],
        ['CTR', percent(t.ctr), percent(p.ctr)],
        ['Average position', round(t.position, 1), round(p.position, 1)],
      ],
    ),
  )

  if (snapshot.inspection.length) {
    const indexed = snapshot.inspection.filter((row) => row.verdict === 'PASS')
    out.push(`## Indexing\n`)
    out.push(`${indexed.length} of ${snapshot.inspection.length} sitemap URLs are on Google.\n`)
    const rest = snapshot.inspection.filter((row) => row.verdict !== 'PASS')
    out.push(
      table(
        ['URL', 'Verdict', 'Coverage', 'Last crawl', 'Google canonical'],
        [...rest, ...indexed].map((row) => [
          pagePath(row.url, origin),
          row.error ? 'error' : row.verdict,
          row.error ?? row.coverageState,
          row.lastCrawlTime?.slice(0, 10) ?? '',
          row.googleCanonical && row.googleCanonical !== row.url ? pagePath(row.googleCanonical, origin) : '',
        ]),
      ),
    )
  }

  const before = new Map(snapshot.previousPages.map((row) => [row.page, row]))
  const queriesPerPage = new Map()
  for (const row of snapshot.queries) queriesPerPage.set(row.page, (queriesPerPage.get(row.page) ?? 0) + 1)
  out.push(`## Pages\n`)
  out.push(
    table(
      ['Page', 'Clicks', 'Impressions', 'Before', 'Position', 'Queries'],
      [...snapshot.pages]
        .sort((a, b) => b.impressions - a.impressions)
        .map((row) => [
          pagePath(row.page, origin),
          row.clicks,
          row.impressions,
          before.get(row.page)?.impressions ?? 0,
          row.position,
          queriesPerPage.get(row.page) ?? 0,
        ]),
    ),
  )

  const byImpressions = [...snapshot.queries].sort((a, b) => b.impressions - a.impressions || a.position - b.position)
  const queryRow = (row) => [row.query, pagePath(row.page, origin), row.impressions, row.clicks, row.position]
  const headings = ['Query', 'Page', 'Impressions', 'Clicks', 'Position']

  out.push(`## Queries on page one or two (position 20 or better)\n`)
  out.push('Closest to clicks: the page already ranks, so deepen the answer it gives.\n')
  out.push(table(headings, byImpressions.filter((row) => row.position <= 20).map(queryRow)))

  out.push(`## Queries further back (position above 20)\n`)
  out.push('Google relates the page to the query but ranks it low: a missing answer, or the wrong page.\n')
  out.push(table(headings, byImpressions.filter((row) => row.position > 20).slice(0, 60).map(queryRow)))

  const top = (rows, key) =>
    [...rows]
      .sort((a, b) => b.impressions - a.impressions)
      .slice(0, 8)
      .map((row) => `${row[key]} ${row.impressions}`)
      .join(', ') || 'none'
  out.push(`## Audience\n`)
  out.push(`Impressions by country: ${top(snapshot.countries, 'country')}.\n`)
  out.push(`Impressions by device: ${top(snapshot.devices, 'device')}.\n`)

  if (snapshot.sitemaps.length) {
    out.push(`## Sitemaps\n`)
    out.push(
      table(
        ['Sitemap', 'Last downloaded', 'Errors', 'Warnings'],
        snapshot.sitemaps.map((row) => [row.path, row.lastDownloaded?.slice(0, 10) ?? '', row.errors ?? 0, row.warnings ?? 0]),
      ),
    )
  }

  return out.join('\n')
}

// ---- CLI ----

function loadEnvFile(filePath, env = process.env) {
  if (!fs.existsSync(filePath)) return
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
    if (!match || env[match[1]] !== undefined) continue
    env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}

async function main(argv) {
  loadEnvFile(path.join(repoRoot, '.env'))
  const siteFlag = argv.indexOf('--site')
  const snapshot = await pullSnapshot({
    site: siteFlag >= 0 ? argv[siteFlag + 1] : undefined,
    inspectUrls: !argv.includes('--no-inspect'),
  })
  const dir = path.join(repoRoot, 'research/search-console')
  fs.mkdirSync(dir, { recursive: true })
  const base = path.join(dir, snapshot.windows.current.end)
  fs.writeFileSync(`${base}.json`, `${JSON.stringify(snapshot, null, 2)}\n`)
  fs.writeFileSync(`${base}.md`, digest(snapshot))
  console.log(
    `${snapshot.site}: ${snapshot.totals.clicks} clicks, ${snapshot.totals.impressions} impressions, ` +
      `${snapshot.queries.length} query rows. Wrote ${path.relative(repoRoot, base)}.{json,md}`,
  )
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}
