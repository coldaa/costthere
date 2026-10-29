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
    if (!country.currencyName) errors.push(`Country ${country.slug} is missing a currency name`)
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
      if (item.bands) {
        const beside = ['low', 'high', 'context'].filter((key) => item[key] != null)
        if (beside.length > 0) errors.push(`${label} ${item.id} has a range beside its bands`)
        if (item.bands.length === 1) errors.push(`${label} ${item.id} has one band`)
        if (!item.bands.some((band) => band.name === 'mid-range')) {
          errors.push(`${label} ${item.id} has bands without mid-range`)
        }
        const names = new Set()
        for (const band of item.bands) {
          if (!BAND_ORDER.includes(band.name) || names.has(band.name)) {
            errors.push(`${label} ${item.id} has band ${band.name}`)
          }
          names.add(band.name)
          if (!(band.low > 0) || !(band.high >= band.low)) errors.push(`${label} ${item.id} ${band.name} has a bad range`)
          if ((band.buys ?? '').length <= 12) errors.push(`${label} ${item.id} ${band.name} needs more on what it buys`)
        }
        continue
      }
      if (!(item.low > 0) || !(item.high >= item.low)) errors.push(`${label} ${item.id} has a bad range`)
      if ((item.context ?? '').length <= 12) errors.push(`${label} ${item.id} needs more context`)
    }

    if (place.groups) {
      const seen = new Set()
      for (const group of place.groups) {
        if (!group.heading) errors.push(`${label} has a heading with no label`)
        for (const id of group.items ?? []) {
          if (seen.has(id)) errors.push(`${label} lists ${id} in more than one group`)
          seen.add(id)
          if (!(place.items ?? []).some((item) => item.id === id)) errors.push(`${label} group lists unknown ${id}`)
        }
      }
      for (const item of place.items ?? []) {
        if (!seen.has(item.id)) errors.push(`${label} leaves ${item.id} out of the groups`)
      }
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

function pricedSpan(item) {
  if (item.bands) {
    const mid = item.bands.find((band) => band.name === 'mid-range')
    if (!mid) throw new Error(`Missing mid-range on ${item.id}`)
    return mid
  }
  return item
}

const COMPARE_ITEM_IDS = ['coffee', 'lunch', 'beer', 'dinner']

function midpoint(item) {
  const span = pricedSpan(item)
  return (span.low + span.high) / 2
}

function roundTo(value, decimals) {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

function joinWithAnd(parts) {
  if (parts.length <= 1) return parts.join('')
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`
  return `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}`
}

function countryAverageSentence(cities, country) {
  const parts = COMPARE_ITEM_IDS.map((id) => {
    const amounts = cities.map((city) => {
      const item = (city.items ?? []).find((entry) => entry.id === id)
      if (!item) throw new Error(`Missing ${id} in ${city.slug}`)
      return midpoint(item)
    })
    const mean = amounts.reduce((sum, value) => sum + value, 0) / amounts.length
    return `${formatAmount(roundTo(mean, country.minorUnits), country)} for ${id}`
  })
  return `The country average is ${joinWithAnd(parts)}.`
}

function citySum(city) {
  return COMPARE_ITEM_IDS.reduce((total, id) => {
    const item = (city.items ?? []).find((entry) => entry.id === id)
    if (!item) throw new Error(`Missing ${id} in ${city.slug}`)
    return total + midpoint(item)
  }, 0)
}

function cheapestCities(cities) {
  const lowest = Math.min(...cities.map((city) => citySum(city)))
  return cities
    .filter((city) => citySum(city) === lowest)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

function cityLabel(city, place) {
  const name = escapeHtml(city.name)
  if (city.slug === place.slug && city.countrySlug === place.countrySlug) return name
  return `<a href="/${escapeHtml(city.countrySlug)}/${escapeHtml(city.slug)}">${name}</a>`
}

function cheapestSentence(cities, place) {
  const verb = cities.length === 1 ? 'is' : 'are'
  const noun = cities.length === 1 ? 'city' : 'cities'
  return `${joinWithAnd(cities.map((city) => cityLabel(city, place)))} ${verb} the cheapest ${noun}.`
}

function renderBrief(place) {
  if (!place.brief) return ''
  return `      <section aria-label="Brief">
        <p class="guide-note">${escapeHtml(place.brief)}</p>
      </section>`
}

function orientationSentence(place, country) {
  return `Use this page to judge a price in ${place.name}. The guide is a typical range in ${country.currencyName}, and the converter puts an amount into your home currency.`
}

function renderComparison(place, country, cities) {
  if (place.kind === 'trek' || cities.length === 0) return ''
  return `      <section aria-label="Comparison">
        <p class="guide-note">${escapeHtml(countryAverageSentence(cities, country))}</p>
        <p class="guide-note">${cheapestSentence(cheapestCities(cities), place)}</p>
      </section>`
}

export function dayTotal(items, lines) {
  const rows = lines.map((line) => {
    const item = items.find((entry) => entry.id === line.id)
    if (!item) throw new Error(`Missing ${line.id}`)
    const span = pricedSpan(item)
    return {
      id: line.id,
      label: line.label ?? item.label,
      low: span.low * line.quantity,
      high: span.high * line.quantity,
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

function orderedCountries(countries) {
  return [...countries].sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

function orderedPlaces(places, countrySlug) {
  return places
    .filter((place) => place.countrySlug === countrySlug)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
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

function joinSourceTitles(titles) {
  if (titles.length === 2) return `${titles[0]} and ${titles[1]}`
  return `${titles.slice(0, -1).join(', ')}, and ${titles[titles.length - 1]}`
}

function verifiedSentence(place) {
  const source = joinSourceTitles(place.sources.map((entry) => entry.title))
  return `Verified against ${source}, sources checked ${reviewLabel(place.reviewDate)}.`
}

export function placeHeading(place) {
  return place.kind === 'trek' ? `Prices for ${place.name}` : `Prices in ${place.name}`
}

export function placeLede(place, country) {
  if (place.answer) return place.answer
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

const BAND_ORDER = ['budget', 'mid-range', 'luxury']
const BAND_LABEL = { budget: 'Budget', 'mid-range': 'Mid-range', luxury: 'Luxury' }

function orderedBands(item) {
  return BAND_ORDER.map((name) => item.bands.find((band) => band.name === name)).filter(Boolean)
}

function renderPriceRow(label, low, high, country) {
  return `          <div class="guide-row" data-low="${low}" data-high="${high}">
            <span>${escapeHtml(label)}</span>
            <strong>${escapeHtml(formatRange(low, high, country))}</strong>
          </div>`
}

function renderRangedItem(item, country) {
  return `        <li>
${renderPriceRow(item.label, item.low, item.high, country)}
          <p>${escapeHtml(item.context)}</p>
        </li>`
}

function renderBandedItem(item, country) {
  const bands = orderedBands(item)
    .map((band) => {
      const tone = band.name === 'mid-range' ? 'mid' : band.name
      return `          <li class="guide-band guide-band-${tone}">
${renderPriceRow(BAND_LABEL[band.name], band.low, band.high, country)}
            <p>${escapeHtml(band.buys)}</p>
          </li>`
    })
    .join('\n')
  return `        <li>
          <h3>${escapeHtml(item.label)}</h3>
          <ol class="guide-bands">
${bands}
          </ol>
        </li>`
}

function renderGuideItem(item, country) {
  return item.bands ? renderBandedItem(item, country) : renderRangedItem(item, country)
}

export function guideItems(place) {
  if (!place.groups?.length) return place.items
  const byId = new Map(place.items.map((item) => [item.id, item]))
  return place.groups.flatMap((group) => group.items.map((id) => byId.get(id)))
}

function renderGuideLists(place, country) {
  const groups = place.groups ?? []
  if (groups.length === 0) {
    return `        <ol class="guide-list">
${place.items.map((item) => renderGuideItem(item, country)).join('\n')}
        </ol>`
  }

  const byId = new Map(place.items.map((item) => [item.id, item]))
  return groups
    .map((group) => {
      const items = group.items.map((id) => byId.get(id))
      return `        <h2>${escapeHtml(group.heading)}</h2>
        <ol class="guide-list">
${items.map((item) => renderGuideItem(item, country)).join('\n')}
        </ol>`
    })
    .join('\n')
}

function offer(name, low, high, description, currency) {
  return {
    '@type': 'AggregateOffer',
    name,
    priceCurrency: currency,
    lowPrice: low,
    highPrice: high,
    description,
  }
}

function itemOffers(item, place, country) {
  if (item.bands) {
    return orderedBands(item).map((band) =>
      offer(
        `${item.label} (${BAND_LABEL[band.name]}) in ${place.name}`,
        band.low,
        band.high,
        band.buys,
        country.currency,
      ),
    )
  }
  return [offer(`${item.label} in ${place.name}`, item.low, item.high, item.context, country.currency)]
}

export function renderPlacePage({ place, country, siblings, siteUrl, stylesheetHref, converterTags, cities }) {
  const catalogue = loadCatalogue(repoRoot)
  const comparisonCities = (cities ?? catalogue.places.filter((entry) => entry.countrySlug === country.slug)).filter(
    (entry) => entry.kind === 'city',
  )
  const canonical = placeCanonical(place, siteUrl)
  const heading = placeHeading(place)
  const lede = placeLede(place, country)
  const title = `${heading}, ${country.name} (${country.currency}) | CostThere`
  const placeType = place.kind === 'trek' ? 'TouristAttraction' : 'City'

  const items = renderGuideLists(place, country)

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
    itemListElement: guideItems(place).flatMap((item) => itemOffers(item, place, country)).map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item,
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
    <main class="app-shell place-shell">
      <header class="masthead home-masthead">
        ${wordmarkHtml()}
${homeMenuHtml(catalogue.countries)}
      </header>
      <h1 class="place-title">${escapeHtml(heading)}</h1>
      <p class="guide-note">${escapeHtml(lede)}</p>
${renderComparison(place, country, comparisonCities)}
${renderBrief(place)}
      <p class="guide-note">${escapeHtml(orientationSentence(place, country))}</p>
      <div id="place-picker"></div>
      <section class="guide" aria-label="${escapeHtml(place.name)} price guide">
${items}
        <p class="guide-note">Typical ranges, not a live menu.</p>
      </section>
      <h2>Currency converter</h2>
      <div id="converter-root" data-currency="${escapeHtml(country.currency)}" data-place="${escapeHtml(place.slug)}"></div>
${siblingNav}
      <section class="place-sources" aria-label="Sources">
        <p class="guide-note">${escapeHtml(verifiedSentence(place))}</p>
        <ul class="sources">
${sources}
        </ul>
      </section>
    </main>
    <!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "98b8445304d143d4847d072365423f3a"}'></script><!-- End Cloudflare Web Analytics -->
  </body>
</html>
`
}

function lucideSvg(paths) {
  return `<svg class="h-12 w-12 origin-left transform-gpu text-[var(--on-surface)] transition-all duration-300 ease-in-out group-hover:scale-75" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
}

function guideSkeletonHtml() {
  const rows = [
    ['Coffee', '44%'],
    ['Casual lunch', '50%'],
    ['Local beer', '36%'],
    ['Short taxi', '54%'],
    ['Typical dinner', '40%'],
  ]
  return `<div class="guide-skeleton" aria-hidden="true">
            <div class="guide-skeleton-shot">
              <div class="converter">
                <div class="field-amount">
                  <span class="skel skel-label"></span>
                  <span class="skel skel-figure"></span>
                </div>
                <div class="field-amount field-home">
                  <span class="skel skel-label skel-short"></span>
                  <span class="skel skel-figure skel-mid"></span>
                </div>
              </div>
              <ol class="guide-list">
${rows
  .map(
    ([label, price]) =>
      `                <li><div class="guide-row"><span>${escapeHtml(label)}</span><span class="skel skel-price" style="width:${price}"></span></div><p class="skel skel-context"></p></li>`,
  )
  .join('\n')}
              </ol>
            </div>
          </div>`
}

function homeBentoCard({ name, className, icon, descriptionHtml, href, cta, backgroundHtml = '' }) {
  return `        <div class="group relative flex flex-col justify-between overflow-hidden rounded-xl bg-[var(--surface-container-low)] [box-shadow:0_0_0_1px_rgba(0,0,0,.03),0_2px_4px_rgba(0,0,0,.05),0_12px_24px_rgba(0,0,0,.05)] ${escapeHtml(className)}">
          <div>${backgroundHtml}</div>
          <div class="home-bento-copy pointer-events-none z-10 flex transform-gpu flex-col gap-1 p-6 pr-16 pb-14">
            ${icon}
            <h3 class="font-[family-name:var(--display)] text-xl font-semibold text-[var(--on-surface)]">${escapeHtml(name)}</h3>
            <p class="max-w-lg text-[var(--on-surface-variant)]">${descriptionHtml}</p>
          </div>
          <div class="pointer-events-none absolute bottom-0 flex w-full transform-gpu flex-row items-center p-4">
            <a class="pointer-events-auto inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium no-underline ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 h-9 px-3 hover:bg-accent hover:text-accent-foreground" href="${escapeHtml(href)}">
              ${escapeHtml(cta)}
              <svg class="ml-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
            </a>
          </div>
          <div class="pointer-events-none absolute inset-0 transform-gpu transition-all duration-300 group-hover:bg-black/[.03]"></div>
        </div>`
}

function renderHomeBento() {
  const cards = [
    homeBentoCard({
      name: 'Bring the right amount',
      className: '',
      icon: lucideSvg(
        '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" /><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />',
      ),
      descriptionHtml:
        "Each city guide gives a range for the things you actually buy, so you can draw roughly the right amount of cash. Add your dates and the cities you're visiting, and CostThere opens on the city you're in today.",
      href: '/colombia',
      cta: 'See Colombia',
      backgroundHtml: guideSkeletonHtml(),
    }),
    homeBentoCard({
      name: 'Know a fair price when you hear one',
      className: '',
      icon: lucideSvg(
        '<path d="M12 3v18" /><path d="m19 8 3 8a5 5 0 0 1-6 0zV7" /><path d="M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1" /><path d="m5 8 3 8a5 5 0 0 1-6 0zV7" /><path d="M7 21h10" />',
      ),
      descriptionHtml:
        'A taxi driver in Cusco says S/40. Is that the airport rate, or the rate for you? The guide says a hop across town is usually S/10 to 15. You can judge the quote in soles, standing on the kerb.',
      href: '/peru/cusco',
      cta: 'Cusco guide',
    }),
    homeBentoCard({
      name: 'Works offline',
      className: '',
      icon: lucideSvg(
        '<path d="M12 20h.01" /><path d="M8.5 16.429a5 5 0 0 1 7 0" /><path d="M5 12.859a10 10 0 0 1 5.17-2.69" /><path d="M19 12.859a10 10 0 0 0-2.007-1.523" /><path d="M2 8.82a15 15 0 0 1 4.177-2.643" /><path d="M22 8.82a15 15 0 0 0-11.288-3.764" /><path d="m2 2 20 20" />',
      ),
      descriptionHtml:
        'The last fetched rate stays on the phone. Convert into <span data-home-currency>dollars</span> when you do want <span data-home-currency>dollars</span>, even with no signal.',
      href: '/colombia',
      cta: 'Open the converter',
    }),
    homeBentoCard({
      name: 'Send one link',
      className: '',
      icon: lucideSvg(
        '<path d="M9 17H7A5 5 0 0 1 7 7h2" /><path d="M15 7h2a5 5 0 1 1 0 10h-2" /><line x1="8" x2="16" y1="12" y2="12" />',
      ),
      descriptionHtml: 'Send one link and everyone on the trip sees the same cities.',
      href: '/trip',
      cta: 'Start a trip',
    }),
    homeBentoCard({
      name: 'Where the numbers come from',
      className: '',
      icon: lucideSvg(
        '<path d="M12 5v16" /><path d="M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z" />',
      ),
      descriptionHtml:
        'Every range lists its sources and the month we checked them. Prices move, so we keep going back to the sources and verifying the figures.',
      href: '/peru',
      cta: 'See Peru',
    }),
  ]

  return `      <section class="home-bento" aria-label="What CostThere does" id="home-features">
        <div class="home-bento-grid">
${cards.join('\n')}
        </div>
      </section>`
}

function priceCloudsHtml() {
  const clouds = [
    ['coffee-paris', 'near', '☕', 'Coffee', 'Paris', '€4', '4', 'EUR'],
    ['coffee-bogota', 'near', '☕', 'Coffee', 'Bogotá', 'COP 8,700', '8700', 'COP'],
    ['beer', 'far', '🍺', 'Beer', 'Cusco', 'S/8', '8', 'PEN'],
    ['taxi', 'far', '🚕', 'Taxi', 'Cartagena', 'COP 15,000', '15000', 'COP'],
    ['pho', 'far', '🍜', 'Pho', 'Hanoi', '₫45,000', '45000', 'VND'],
    ['onigiri', 'far', '🍙', 'Onigiri', 'Tokyo', '¥180', '180', 'JPY'],
  ]
  return clouds
    .map(
      ([id, depth, emoji, name, city, price, amount, currency]) => `          <div class="price-cloud price-cloud--${id} price-cloud--${depth}" data-cloud-amount="${escapeHtml(amount)}" data-cloud-currency="${escapeHtml(currency)}">
            <span class="price-cloud-emoji">${emoji}</span>
            <span class="price-cloud-copy">
              <span class="price-cloud-name">${escapeHtml(name)}</span>
              <span class="price-cloud-place">${escapeHtml(city)}</span>
            </span>
            <strong class="price-cloud-tag"><span class="price-cloud-local">${escapeHtml(price)}</span><span class="price-cloud-home"></span></strong>
          </div>`,
    )
    .join('\n')
}

function flagCloudsHtml() {
  const flags = ['colombia', 'peru', 'france', 'japan', 'italy', 'vietnam']
  return flags
    .map(
      (id) => `          <div class="flag-cloud flag-cloud--${id}">
            <span class="flag-cloud-flag"></span>
          </div>`,
    )
    .join('\n')
}

function homeMenuHtml(countryList) {
  const links = orderedCountries(countryList)
    .map((item) => `            <a href="/${escapeHtml(item.slug)}">${escapeHtml(item.name)} prices</a>`)
    .join('\n')
  return `        <div class="home-menu">
          <button type="button" class="home-menu-trigger" aria-expanded="false" aria-controls="home-menu-panel">Menu</button>
          <nav id="home-menu-panel" class="home-menu-panel" aria-label="Menu" hidden>
            <a href="/trip">My Trips</a>
${links}
          </nav>
        </div>`
}

function homeCountryMenuHtml() {
  return `        <div class="home-country">
          <button type="button" class="home-country-trigger" id="home-country-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="home-country-menu">Pick a country to get started</button>
          <ul class="home-country-menu" id="home-country-menu" role="listbox" aria-labelledby="home-country-trigger" hidden>
            <li><a class="home-country-option home-country-option--colombia" href="/colombia" role="option"><span class="home-country-flag" aria-hidden="true"></span>Colombia</a></li>
            <li><a class="home-country-option home-country-option--peru" href="/peru" role="option"><span class="home-country-flag" aria-hidden="true"></span>Peru</a></li>
            <li><span class="home-country-option home-country-option--soon home-country-option--japan" role="option" aria-disabled="true" aria-label="Japan, coming soon"><span class="home-country-flag" aria-hidden="true"></span><span class="home-country-name">Japan</span><span class="home-country-soon">Coming soon</span></span></li>
            <li><span class="home-country-option home-country-option--soon home-country-option--france" role="option" aria-disabled="true" aria-label="France, coming soon"><span class="home-country-flag" aria-hidden="true"></span><span class="home-country-name">France</span><span class="home-country-soon">Coming soon</span></span></li>
          </ul>
        </div>`
}

export function renderHomePage({ catalogue, stylesheetHref, siteUrl, tripScriptHref = '/src/home-trip.ts' }) {
  const origin = siteUrl.replace(/\/$/, '')
  const colombia = catalogue.countries.find((country) => country.slug === 'colombia')
  const cartagena = catalogue.places.find((place) => place.slug === 'cartagena')
  if (!colombia || !cartagena) throw new Error('Cartagena is missing from the catalogue')

  const countries = orderedCountries(catalogue.countries)
  const day = dayTotal(cartagena.items, CARTAGENA_DAY)
  const rows = day.rows
    .map(
      (row) =>
        `            <div class="receipt-row"><dt>${escapeHtml(row.label)}</dt><dd>${escapeHtml(formatRange(row.low, row.high, colombia))}</dd></div>`,
    )
    .join('\n')
  const total = formatRange(day.low, day.high, colombia)
  const cityOptions = countries
    .flatMap((item) =>
      orderedPlaces(catalogue.places, item.slug).map((place) => {
        const selected = place.slug === 'cartagena' ? ' aria-selected="true"' : ''
        return `            <li><a href="/${escapeHtml(item.slug)}/${escapeHtml(place.slug)}" role="option"${selected}>${escapeHtml(place.name)}</a></li>`
      }),
    )
    .join('\n')
  const catalogueSections = countries
    .map((item) => {
      const links = orderedPlaces(catalogue.places, item.slug)
        .map(
          (place) =>
            `            <li><a href="/${escapeHtml(item.slug)}/${escapeHtml(place.slug)}">${escapeHtml(place.name)}</a></li>`,
        )
        .join('\n')
      return `          <section>
            <h3><a href="/${escapeHtml(item.slug)}">${escapeHtml(item.name)}</a></h3>
            <ul class="city-guides">
${links}
            </ul>
          </section>`
    })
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
    <main class="app-shell home-shell">
      <header class="masthead home-masthead">
        ${wordmarkHtml()}
${homeMenuHtml(countries)}
      </header>
      <section class="home-hero" aria-label="Get started">
        <div class="home-hero-sky" aria-hidden="true">
${priceCloudsHtml()}
${flagCloudsHtml()}
        </div>
        <div class="home-hero-copy">
          <h1 class="place-title">Know what things <span class="home-hero-accent">cost</span> before you get <span class="home-hero-accent">there.</span></h1>
${homeCountryMenuHtml()}
          <div id="saved-trip" class="trip-callout" hidden></div>
        </div>
      </section>
      <script type="module" src="${escapeHtml(tripScriptHref)}"></script>

${renderHomeBento()}
      <script id="home-currency">${homeCurrencyScript()}</script>

      <div class="home-intro">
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
          <p>This day is priced from the mid-range, including lunch inside the walls. <a href="/colombia/cartagena">See the Cartagena guide</a></p>
        </section>
      </div>

      <div class="home-catalogue">
        <div class="home-catalogue-grid">
${catalogueSections}
        </div>
      </div>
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

export function renderNotFound({ stylesheetHref }) {
  return `<!doctype html>
<html lang="en-GB">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#003893" />
    <meta name="robots" content="noindex" />
    <title>Page not found | CostThere</title>
    <link rel="stylesheet" href="${escapeHtml(stylesheetHref)}" />
  </head>
  <body>
    <main class="app-shell not-found">
      <header class="masthead">
        ${wordmarkHtml()}
      </header>
      <h1 class="place-title">This page isn't here.</h1>
      <p>CostThere doesn't have a page at this address.</p>
      <p><a href="/">Back to the start</a></p>
    </main>
  </body>
</html>
`
}

export function serveRewrites(slugs) {
  const hubs = [...(slugs ?? loadCatalogue(repoRoot).countries.map((country) => country.slug))].sort((a, b) =>
    a.localeCompare(b, 'en'),
  )
  return [
    ...hubs.map((slug) => ({ source: `/${slug}`, destination: '/index.html' })),
    { source: '/trip', destination: '/trip/index.html' },
    { source: '/', destination: '/home.html' },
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

  fs.writeFileSync(path.join(dist, '404.html'), renderNotFound({ stylesheetHref }))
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
