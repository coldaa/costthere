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

function wordmarkHtml(tag = 'p') {
  return `<${tag} class="wordmark"><a href="/"><img class="marque" src="/logo-mark.png" alt="" width="32" height="32" /><span>CostThere</span></a></${tag}>`
}

export function formatAmount(value, country) {
  const formatted = new Intl.NumberFormat('en-GB', {
    minimumFractionDigits: country.minorUnits,
    maximumFractionDigits: country.minorUnits,
  }).format(value)
  return `${country.symbol} ${formatted}`
}

export const CARTAGENA_DAY = [
  { id: 'coffee', quantity: 1 },
  { id: 'lunch', quantity: 1 },
  { id: 'beer', quantity: 2, label: 'Two local beers' },
  { id: 'taxi', quantity: 1 },
  { id: 'dinner', quantity: 1 },
]

const PLACE_ORDER = [
  'bogota',
  'palomino',
  'cartagena',
  'salento',
  'medellin',
  'cusco',
  'salkantay',
  'arequipa',
  'colca',
  'huacachina',
  'lima',
]

const HOME_CURRENCY_NAMES = {
  USD: 'dollars',
  GBP: 'pounds',
  EUR: 'euros',
  CAD: 'Canadian dollars',
  AUD: 'Australian dollars',
}

const EURO_REGIONS = [
  'AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR',
  'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK',
]

const EURO_LANGUAGES = [
  'de', 'el', 'es', 'et', 'fi', 'fr', 'ga', 'hr', 'it', 'lt', 'lv', 'mt', 'nl', 'pt', 'sk', 'sl',
]

export function dayTotal(items, lines) {
  const rows = lines.map((line) => {
    const item = items.find((entry) => entry.id === line.id)
    if (!item) throw new Error(`Missing ${line.id}`)
    return {
      id: line.id,
      label: line.label ?? item.label,
      low: item.low * line.quantity,
      high: item.high * line.quantity,
    }
  })

  return {
    rows,
    low: rows.reduce((sum, row) => sum + row.low, 0),
    high: rows.reduce((sum, row) => sum + row.high, 0),
  }
}

function homeCurrencyScript() {
  return `(function () {
  var names = ${JSON.stringify(HOME_CURRENCY_NAMES)};
  var euroRegions = ${JSON.stringify(EURO_REGIONS)};
  var euroLanguages = ${JSON.stringify(EURO_LANGUAGES)};
  function fromLocale(locale) {
    var language = '';
    var region = null;
    try {
      var parsed = new Intl.Locale(String(locale).trim().replace(/_/g, '-'));
      language = parsed.language.toLowerCase();
      region = parsed.region ? parsed.region.toUpperCase() : null;
    } catch (error) {
      return 'USD';
    }
    if (region === 'US') return 'USD';
    if (region === 'GB') return 'GBP';
    if (region === 'CA') return 'CAD';
    if (region === 'AU') return 'AUD';
    if (region && euroRegions.indexOf(region) !== -1) return 'EUR';
    if (!region && euroLanguages.indexOf(language) !== -1) return 'EUR';
    return 'USD';
  }
  var currency = 'USD';
  try {
    var saved = localStorage.getItem('trip-money-home-currency');
    if (saved && Object.prototype.hasOwnProperty.call(names, saved)) currency = saved;
    else currency = fromLocale(navigator.language || '');
  } catch (error) {}
  var word = names[currency] || 'dollars';
  if (word === 'dollars') return;
  var nodes = document.querySelectorAll('[data-home-currency]');
  for (var i = 0; i < nodes.length; i++) nodes[i].textContent = word;
})();`
}

function orderedPlaces(places, countrySlug) {
  return places
    .filter((place) => place.countrySlug === countrySlug)
    .sort((a, b) => {
      const left = PLACE_ORDER.indexOf(a.slug)
      const right = PLACE_ORDER.indexOf(b.slug)
      if (left < 0 || right < 0) throw new Error(`No home page order for ${left < 0 ? a.slug : b.slug}`)
      return left - right
    })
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

export function placeHeading(place) {
  return place.kind === 'trek' ? `Prices for ${place.name}` : `Prices in ${place.name}`
}

export function placeLede(place, country) {
  const where = place.kind === 'trek' ? 'for' : 'in'
  return `Typical prices ${where} ${place.name}, ${country.name}, sources checked ${reviewLabel(place.reviewDate)}.`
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
        ${wordmarkHtml()}
      </header>
      <h1 class="place-title">${escapeHtml(heading)}</h1>
      <p class="guide-note">${escapeHtml(lede)}</p>
      <div id="converter-root" data-currency="${escapeHtml(country.currency)}" data-place="${escapeHtml(place.slug)}"></div>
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

export function renderHomePage({ catalogue, stylesheetHref, siteUrl, tripScriptHref = '/src/home-trip.ts' }) {
  const origin = siteUrl.replace(/\/$/, '')
  const colombia = catalogue.countries.find((country) => country.slug === 'colombia')
  const cartagena = catalogue.places.find((place) => place.slug === 'cartagena')
  if (!colombia || !cartagena) throw new Error('Cartagena is missing from the catalogue')

  const day = dayTotal(cartagena.items, CARTAGENA_DAY)
  const rows = day.rows
    .map(
      (row) =>
        `            <div class="receipt-row"><dt>${escapeHtml(row.label)}</dt><dd>${escapeHtml(formatRange(row.low, row.high, colombia))}</dd></div>`,
    )
    .join('\n')
  const total = formatRange(day.low, day.high, colombia)
  const placeList = (countrySlug) =>
    orderedPlaces(catalogue.places, countrySlug)
      .map(
        (place) =>
          `            <li><a href="/${escapeHtml(countrySlug)}/${escapeHtml(place.slug)}">${escapeHtml(place.name)}</a></li>`,
      )
      .join('\n')
  const cityOptions = ['colombia', 'peru']
    .flatMap((countrySlug) =>
      orderedPlaces(catalogue.places, countrySlug).map((place) => {
        const selected = place.slug === 'cartagena' ? ' aria-selected="true"' : ''
        return `            <li><a href="/${escapeHtml(countrySlug)}/${escapeHtml(place.slug)}" role="option"${selected}>${escapeHtml(place.name)}</a></li>`
      }),
    )
    .join('\n')

  const description =
    'Local prices for coffee, lunch, taxis and dinner in Colombia and Peru, in pesos and soles, so you can plan spending money and judge a quote.'

  return `<!doctype html>
<html lang="en-GB">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#003893" />
    <title>Know what things cost before you get there | CostThere</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(`${origin}/`)}" />
    <link rel="stylesheet" href="${escapeHtml(stylesheetHref)}" />
  </head>
  <body>
    <main class="app-shell">
      <header class="masthead">
        ${wordmarkHtml()}
      </header>
      <h1 class="place-title">Know what things cost before you get there.</h1>
      <p>Local prices for coffee, lunch, taxis and dinner in the cities you're visiting, written in pesos and soles, with a converter on the same page.</p>
      <nav class="home-actions" aria-label="Countries">
        <a href="/colombia">Colombia prices</a>
        <a href="/peru">Peru prices</a>
      </nav>
      <div id="saved-trip" class="trip-callout" hidden></div>
      <script type="module" src="${escapeHtml(tripScriptHref)}"></script>

      <section class="receipt" aria-label="A day in Cartagena">
        <h2>
          A day in
          <button type="button" class="home-city-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="home-city-menu" id="home-city-trigger">Cartagena</button>
        </h2>
        <ul class="destination-menu" id="home-city-menu" role="listbox" aria-labelledby="home-city-trigger" hidden>
${cityOptions}
        </ul>
        <dl>
${rows}
        </dl>
        <p class="receipt-total"><span>About</span> <strong>${escapeHtml(total)} a day</strong></p>
        <p>Eat in Getsemaní and you'll find places near the bottom of that range. Eat inside the walls and you'll find the top. <a href="/colombia/cartagena">See the Cartagena guide</a></p>
      </section>

      <h2>Bring the right amount</h2>
      <p>Budget advice tends to give you one figure for a whole country. A day in Palomino is not a day in Medellín. Each city guide gives a range for the things you actually buy, so you can add up a day, multiply it by your nights there, and draw roughly the right amount of cash before you leave the airport. Fewer trips to the cash machine means fewer withdrawal fees.</p>
      <p>Add your dates and the cities you're visiting, in the order you're doing them. CostThere will open on the city you're in today, so the prices on your screen match the street outside. Five cities over three weeks is five sets of prices. Keep them in one place with your dates, and you stop searching for the next guide on a bus with one bar of signal.</p>
      <p>Send one link and everyone on the trip sees the same cities, dates and prices, with nothing to sign up for. Useful when you're putting money into a shared kitty, or when one person did the planning and everyone else just wants to know how much to bring.</p>

      <h2>Know a fair price when you hear one</h2>
      <p>A taxi driver in Cusco says S/40. Is that the airport rate, or the rate for you? The guide says a hop across town is usually S/10 to 15, and the airport run is S/30 to 40. Every range comes with a line of local context: where it's cheaper, where it isn't, and what to look out for. You can judge the quote in soles, standing on the kerb, without doing sums in your head.</p>

      <h2>Stop converting everything</h2>
      <p>Converting every price into <span data-home-currency>dollars</span> is slow, and it never quite tells you whether something is good value there. The guides are written in the currency you're spending, so you learn what normal looks like in a day or two instead of a week. When you do want <span data-home-currency>dollars</span>, the converter is on the same page, and it keeps the last rate it fetched when you lose signal.</p>
      <script id="home-currency">${homeCurrencyScript()}</script>

      <h2>Where the numbers come from</h2>
      <p>Every range lists its sources and the month we checked them. Where a city publishes official fares, like Cartagena's 2026 bus fares, we use those. The rest we cross-check against cost-of-living data and recent travel reports. Prices move, fastest in the places tourism is changing, so we keep going back to the sources and verifying the figures. The date on each guide tells you how recent they are.</p>

      <h2>Pick a country to start</h2>
      <section>
        <h3><a href="/colombia">Colombia</a>, in pesos</h3>
        <ul class="city-guides">
${placeList('colombia')}
        </ul>
        <h3><a href="/peru">Peru</a>, in soles</h3>
        <ul class="city-guides">
${placeList('peru')}
        </ul>
      </section>
    </main>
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
  const homeUrl = `  <url><loc>${escapeHtml(`${origin}/`)}</loc></url>`
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[homeUrl, ...countryUrls, ...placeUrls].join('\n')}
</urlset>
`
}

export function renderRobots(siteUrl) {
  return `User-agent: *
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
`
}

export function tripShellHtml(indexHtml) {
  if (indexHtml.includes('name="robots"')) {
    throw new Error('App shell already sets robots')
  }
  const head = indexHtml.indexOf('<head>')
  if (head === -1) throw new Error('App shell has no head')
  const insertAt = head + '<head>'.length
  return `${indexHtml.slice(0, insertAt)}<meta name="robots" content="noindex">${indexHtml.slice(insertAt)}`
}

export function serveRewrites() {
  return [
    { source: '/colombia', destination: '/index.html' },
    { source: '/peru', destination: '/index.html' },
    { source: '/trip', destination: '/trip/index.html' },
    { source: '/', destination: '/home.html' },
    // Letters only: serve reapplies rules to the rewritten path, and a bare :country also matches index.html.
    { source: '/:country([a-z]+)', destination: '/home.html' },
  ]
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

  fs.mkdirSync(path.join(dist, 'trip'), { recursive: true })
  fs.writeFileSync(path.join(dist, 'trip', 'index.html'), tripShellHtml(indexHtml))

  fs.writeFileSync(path.join(dist, 'sitemap.xml'), renderSitemap(catalogue, origin))
  fs.writeFileSync(path.join(dist, 'robots.txt'), renderRobots(origin))
  fs.writeFileSync(
    path.join(dist, 'serve.json'),
    `${JSON.stringify({ cleanUrls: true, rewrites: serveRewrites() }, null, 2)}\n`,
  )
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : ''
if (import.meta.url === entry) {
  renderDist({ root: repoRoot, siteUrl: process.env.SITE_URL || DEFAULT_SITE_URL })
}
