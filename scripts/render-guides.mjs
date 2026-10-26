import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const DEFAULT_SITE_URL = 'https://costthere.com'

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const CITY_ITEM_IDS = ['coffee', 'lunch', 'beer', 'water', 'taxi', 'transit', 'dinner']
export const TREK_ITEM_IDS = ['meal', 'water', 'snack', 'tip', 'extra']

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export function loadCatalogue(root) {
  const countriesDir = path.join(root, 'data/catalogue/countries')
  const placesDir = path.join(root, 'data/catalogue/places')
  const countries = fs
    .readdirSync(countriesDir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const country = JSON.parse(fs.readFileSync(path.join(countriesDir, file), 'utf8'))
      const fileSlug = file.slice(0, -'.json'.length)
      if (country.slug !== fileSlug) {
        throw new Error(`Country slug ${country.slug} does not match ${file}`)
      }
      return country
    })

  const places = []
  for (const countrySlug of fs.readdirSync(placesDir)) {
    const dir = path.join(placesDir, countrySlug)
    if (!fs.statSync(dir).isDirectory()) continue
    for (const file of fs.readdirSync(dir).filter((entry) => entry.endsWith('.json'))) {
      const place = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))
      const fileSlug = file.slice(0, -'.json'.length)
      if (place.slug !== fileSlug) {
        throw new Error(`Place slug ${place.slug} does not match ${countrySlug}/${file}`)
      }
      places.push({ ...place, countrySlug })
    }
  }

  places.sort((a, b) => a.countrySlug.localeCompare(b.countrySlug, 'en') || a.slug.localeCompare(b.slug, 'en'))
  return { countries, places }
}

export function validateCatalogue(catalogue) {
  const errors = []
  const countries = new Map()
  const slugs = new Set()

  for (const country of catalogue.countries) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(country.slug ?? '')) errors.push(`Bad country slug: ${country.slug}`)
    if (!country.name) errors.push(`Country ${country.slug} is missing a name`)
    if (!/^[A-Z]{2}$/.test(country.iso ?? '')) errors.push(`Country ${country.slug} needs an ISO code`)
    if (!/^[A-Z]{3}$/.test(country.currency ?? '')) errors.push(`Country ${country.slug} needs a currency code`)
    if (!country.symbol) errors.push(`Country ${country.slug} is missing a symbol`)
    if (!Number.isInteger(country.minorUnits) || country.minorUnits < 0) {
      errors.push(`Country ${country.slug} has invalid minor units`)
    }
    if (!country.timezone) errors.push(`Country ${country.slug} is missing a timezone`)
    if (countries.has(country.slug)) errors.push(`Duplicate country ${country.slug}`)
    countries.set(country.slug, country)
  }

  for (const place of catalogue.places) {
    const label = `${place.countrySlug}/${place.slug}`
    if (!countries.has(place.countrySlug)) errors.push(`${label} is not in a known country`)
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(place.slug ?? '')) errors.push(`Bad place slug: ${label}`)
    if (!place.name) errors.push(`${label} is missing a name`)
    if (place.kind !== 'city' && place.kind !== 'trek') errors.push(`${label} has kind ${place.kind}`)
    if (!/^\d{4}-\d{2}$/.test(place.reviewDate ?? '')) errors.push(`${label} has review date ${place.reviewDate}`)
    if (slugs.has(place.slug)) errors.push(`Duplicate place slug ${place.slug}`)
    slugs.add(place.slug)

    const required = place.kind === 'trek' ? TREK_ITEM_IDS : CITY_ITEM_IDS
    const ids = new Set((place.items ?? []).map((item) => item.id))
    for (const id of required) {
      if (!ids.has(id)) errors.push(`${label} is missing ${id}`)
    }

    for (const item of place.items ?? []) {
      if (!(item.low > 0) || !(item.high >= item.low)) errors.push(`${label} ${item.id} has a bad range`)
      if ((item.context ?? '').length <= 12) errors.push(`${label} ${item.id} needs more context`)
    }

    if ((place.sources ?? []).length === 0) errors.push(`${label} has no sources`)
    for (const source of place.sources ?? []) {
      if ((source.title ?? '').length <= 3) errors.push(`${label} has a source without a title`)
      if (!/^https:\/\//.test(source.url ?? '')) errors.push(`${label} has a source that is not https`)
    }
  }

  if (errors.length > 0) {
    throw new Error(errors.join('\n'))
  }
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function formatAmount(value, country) {
  const formatted = new Intl.NumberFormat('en-GB', {
    minimumFractionDigits: country.minorUnits,
    maximumFractionDigits: country.minorUnits,
  }).format(value)
  return `${country.symbol} ${formatted}`
}

export function formatRange(low, high, country) {
  if (low === high) return formatAmount(low, country)
  const highText = formatAmount(high, country)
  const prefix = `${country.symbol} `
  return `${formatAmount(low, country)} to ${highText.startsWith(prefix) ? highText.slice(prefix.length) : highText}`
}

export function reviewLabel(reviewDate) {
  const match = /^(\d{4})-(\d{2})$/.exec(reviewDate)
  if (!match) return reviewDate
  const month = MONTHS[Number(match[2]) - 1]
  return month ? `${month} ${match[1]}` : reviewDate
}

function representativeItem(place) {
  return place.items.find((item) => item.id === 'lunch') ?? place.items.find((item) => item.id === 'meal') ?? place.items[0]
}

export function placeHeading(place) {
  return place.kind === 'trek' ? `Prices for ${place.name}` : `Prices in ${place.name}`
}

export function placeLede(place, country) {
  const item = representativeItem(place)
  const where = place.kind === 'trek' ? 'for' : 'in'
  return `Typical prices ${where} ${place.name}, ${country.name}, sources checked ${reviewLabel(place.reviewDate)}. ${item.label} is ${formatRange(item.low, item.high, country)}.`
}

export function placeCanonical(place, siteUrl) {
  return `${siteUrl}/${place.countrySlug}/${place.slug}`
}

function jsonLdScript(data) {
  const json = JSON.stringify(data).replaceAll('<', '\\u003c')
  return `<script type="application/ld+json">${json}</script>`
}

export function converterTagsFromPlaceHtml(html) {
  const scripts = [...html.matchAll(/<script type="module"[^>]*src="[^"]+"[^>]*><\/script>/g)].map(
    (match) => match[0],
  )
  const preloads = [...html.matchAll(/<link rel="modulepreload"[^>]*>/g)].map((match) => match[0])
  if (scripts.length === 0) throw new Error('Built place.html has no converter script')
  return [...preloads, ...scripts].join('\n    ')
}

export function renderPlacePage({ place, country, siblings, siteUrl, stylesheetHref, converterTags }) {
  const canonical = placeCanonical(place, siteUrl)
  const heading = placeHeading(place)
  const lede = placeLede(place, country)
  const title = `${heading}, ${country.name} (${country.currency}) | CostThere`
  const checked = reviewLabel(place.reviewDate)
  const placeType = place.kind === 'trek' ? 'TouristAttraction' : 'City'

  const items = place.items
    .map(
      (item) => `        <li>
          <div class="guide-row">
            <span>${escapeHtml(item.label)}</span>
            <strong>${escapeHtml(formatRange(item.low, item.high, country))}</strong>
          </div>
          <p>${escapeHtml(item.context)}</p>
        </li>`,
    )
    .join('\n')

  const sources = place.sources
    .map(
      (source) =>
        `        <li><a href="${escapeHtml(source.url)}">${escapeHtml(source.title)}</a></li>`,
    )
    .join('\n')

  const siblingLinks = siblings
    .map((sibling) => `      <li><a href="/${sibling.countrySlug}/${sibling.slug}">${escapeHtml(sibling.name)}</a></li>`)
    .join('\n')

  const siblingNav =
    siblings.length === 0
      ? ''
      : `    <nav aria-label="Other places in ${escapeHtml(country.name)}">
      <h2>Other places in ${escapeHtml(country.name)}</h2>
      <ul class="place-nav">
${siblingLinks}
      </ul>
    </nav>`

  const offers = {
    '@type': 'ItemList',
    itemListElement: place.items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'AggregateOffer',
        name: `${item.label} in ${place.name}`,
        priceCurrency: country.currency,
        lowPrice: item.low,
        highPrice: item.high,
        description: item.context,
      },
    })),
  }

  const pageLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    url: canonical,
    dateModified: `${place.reviewDate}-01`,
    inLanguage: 'en-GB',
    description: lede,
    about: {
      '@type': placeType,
      name: place.name,
      containedInPlace: {
        '@type': 'Country',
        name: country.name,
        identifier: country.iso,
      },
    },
    mainEntity: offers,
  }

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'CostThere', item: `${siteUrl}/` },
      { '@type': 'ListItem', position: 2, name: country.name, item: `${siteUrl}/${country.slug}` },
      { '@type': 'ListItem', position: 3, name: place.name, item: canonical },
    ],
  }

  return `<!doctype html>
<html lang="en-GB" data-country="${escapeHtml(country.slug)}" data-currency="${escapeHtml(country.currency)}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(lede)}" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(lede)}" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="en_GB" />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="stylesheet" href="${escapeHtml(stylesheetHref)}" />
    ${converterTags}
    ${jsonLdScript(pageLd)}
    ${jsonLdScript(breadcrumbLd)}
  </head>
  <body>
    <main class="app-shell">
      <header class="masthead">
        <p class="wordmark"><a href="/${escapeHtml(country.slug)}">CostThere</a></p>
      </header>
      <h1 class="place-title">${escapeHtml(heading)}</h1>
      <p class="guide-note">${escapeHtml(lede)}</p>
      <div id="converter-root" data-currency="${escapeHtml(country.currency)}"></div>
      <section class="guide" aria-label="${escapeHtml(place.name)} price guide">
        <ol class="guide-list">
${items}
        </ol>
        <p class="guide-note">Sources checked ${escapeHtml(checked)}. Typical ranges, not a live menu.</p>
        <ul class="sources">
${sources}
        </ul>
      </section>
${siblingNav}
    </main>
    <!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "98b8445304d143d4847d072365423f3a"}'></script><!-- End Cloudflare Web Analytics -->
  </body>
</html>
`
}

export function renderSitemap({ countries, places }, siteUrl) {
  const origin = siteUrl.replace(/\/$/, '')
  const countryUrls = [...countries]
    .sort((a, b) => a.slug.localeCompare(b.slug, 'en'))
    .map((country) => {
      const lastmod = places
        .filter((place) => place.countrySlug === country.slug)
        .map((place) => place.reviewDate)
        .sort()
        .at(-1)
      return `  <url><loc>${escapeHtml(`${origin}/${country.slug}`)}</loc><lastmod>${lastmod}-01</lastmod></url>`
    })
  const placeUrls = places.map((place) => {
    const loc = placeCanonical(place, siteUrl)
    return `  <url><loc>${escapeHtml(loc)}</loc><lastmod>${place.reviewDate}-01</lastmod></url>`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...countryUrls, ...placeUrls].join('\n')}
</urlset>
`
}

export function renderRobots(siteUrl) {
  return `User-agent: *
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
`
}

export function stylesheetHrefFromIndex(html) {
  const tag = html.match(/<link[^>]*rel="stylesheet"[^>]*>/)
  const href = tag?.[0].match(/href="([^"]+)"/)
  if (!href) throw new Error('Built index.html has no stylesheet link')
  return href[1]
}

export function renderDist({ root, siteUrl = DEFAULT_SITE_URL } = {}) {
  const catalogue = loadCatalogue(root)
  validateCatalogue(catalogue)
  const dist = path.join(root, 'dist')
  const indexHtml = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
  const stylesheetHref = stylesheetHrefFromIndex(indexHtml)
  const converterTags = converterTagsFromPlaceHtml(fs.readFileSync(path.join(dist, 'place.html'), 'utf8'))
  const origin = siteUrl.replace(/\/$/, '')
  const countries = new Map(catalogue.countries.map((country) => [country.slug, country]))

  for (const place of catalogue.places) {
    const country = countries.get(place.countrySlug)
    const siblings = catalogue.places
      .filter((other) => other.countrySlug === place.countrySlug && other.slug !== place.slug)
      .sort((a, b) => a.name.localeCompare(b.name, 'en'))
    const html = renderPlacePage({ place, country, siblings, siteUrl: origin, stylesheetHref, converterTags })
    const dir = path.join(dist, place.countrySlug, place.slug)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'index.html'), html)
  }

  fs.writeFileSync(path.join(dist, 'sitemap.xml'), renderSitemap(catalogue, origin))
  fs.writeFileSync(path.join(dist, 'robots.txt'), renderRobots(origin))
  fs.writeFileSync(
    path.join(dist, 'serve.json'),
    `${JSON.stringify(
      {
        cleanUrls: true,
        rewrites: [
          { source: '/', destination: '/index.html' },
          { source: '/:country', destination: '/index.html' },
        ],
      },
      null,
      2,
    )}\n`,
  )
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : ''
if (import.meta.url === entry) {
  renderDist({ root: repoRoot, siteUrl: process.env.SITE_URL || DEFAULT_SITE_URL })
}
