import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { checkedLabel, escapeHtml, formatAmount, formatRange, renderGuideSection, sourceLine } from './guide-html.mjs'
import { renderTours, toursErrors } from './tours-html.mjs'
import { FACT_TOPICS, factHeading } from './place-merge.mjs'
import { applyOfferLinks } from './offer-links.mjs'
import { countryHubSections } from './country-hub.mjs'
import { fetchUsdRates, usdRatesScript } from './usd-rates.mjs'
import {
  COMPARE_ITEM_IDS,
  compareItem,
  countryAverages,
  geometricMean,
  midpoint,
  pricedSpan,
  roundForDisplay as roundForMeta,
  roundTo,
  siteExpenseIndex,
} from './price-index.mjs'

export { escapeHtml, formatAmount, formatRange, renderGuideSection }
export { countryAverages, siteExpenseIndex }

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

// Written before the build by fetch-offer-links.mjs, and absent without a token.
export const GENERATED_OFFER_LINKS = 'data/catalogue/links/offer-links.json'

function readGeneratedOfferLinks(root) {
  const file = path.join(root, GENERATED_OFFER_LINKS)
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
}

export function loadCatalogue(root, { generatedLinks = true } = {}) {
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
  const catalogue = { countries, places }
  return generatedLinks ? applyOfferLinks(catalogue, readGeneratedOfferLinks(root)) : catalogue
}

function offerErrors(country) {
  const errors = []
  const label = `Country ${country.slug} offer`
  const { offer } = country
  if (!offer.partner) errors.push(`${label} is missing a partner`)
  if (!offer.product) errors.push(`${label} is missing a product`)
  // Links are optional: a page whose link is missing shows no offer.
  for (const key of ['countryLink', 'tripLink']) {
    if (offer[key] != null && !/^https:\/\//.test(offer[key])) errors.push(`${label} has a bad ${key}`)
  }
  for (const end of ['low', 'high']) {
    if (!offer[end]?.plan) errors.push(`${label} ${end} plan needs a label`)
    if (!(offer[end]?.usd > 0)) errors.push(`${label} ${end} plan needs a positive price`)
  }
  if (offer.low?.usd > offer.high?.usd) errors.push(`${label} low price is above its high price`)
  return errors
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
    if (country.offer) errors.push(...offerErrors(country))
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
    if (place.offerLink != null) {
      if (!/^https:\/\//.test(place.offerLink)) errors.push(`${label} has an offer link that is not https`)
      if (!countries.get(place.countrySlug)?.offer) {
        errors.push(`${label} has an offer link but ${place.countrySlug} has no offer`)
      }
    }
    errors.push(...toursErrors(place, label))
    if (slugs.has(place.slug)) errors.push(`Duplicate place slug ${place.slug}`)
    slugs.add(place.slug)

    if (place.kind === 'trek') {
      const ids = new Set((place.items ?? []).map((item) => item.id))
      for (const id of TREK_ITEM_IDS) {
        if (!ids.has(id)) errors.push(`${label} is missing ${id}`)
      }
    }

    for (const fact of place.facts ?? []) {
      if (!FACT_TOPICS[fact.topic]) errors.push(`${label} has a fact with unknown topic ${fact.topic}`)
      if ((fact.text ?? '').length <= 20) errors.push(`${label} has a fact that needs more text`)
      if (!/^https:\/\//.test(fact.source?.url ?? '')) errors.push(`${label} has a fact without an https source`)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fact.checked ?? '')) errors.push(`${label} has a fact without a check date`)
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
          if (band.points) {
            const where = `${label} ${item.id} ${band.name}`
            if (band.source) errors.push(`${where} has a source and points`)
            if (band.points.length < 2) errors.push(`${where} has one point`)
            for (const point of band.points) {
              if (!/^https:\/\//.test(point.source?.url ?? '')) errors.push(`${where} has a point without an https URL`)
              if (!/^\d{4}-\d{2}-\d{2}$/.test(point.checked ?? '')) errors.push(`${where} has a point without a check date`)
              if (!(point.low > 0) || !(point.high >= point.low)) errors.push(`${where} has a point with a bad range`)
            }
            const low = Math.min(...band.points.map((point) => point.low))
            const high = Math.max(...band.points.map((point) => point.high))
            if (band.low !== low || band.high !== high) {
              errors.push(`${where} runs ${band.low} to ${band.high}, not the ${low} to ${high} its points span`)
            }
          }
          if (band.source || band.checked) {
            if (!/^https:\/\//.test(band.source?.url ?? '')) {
              errors.push(`${label} ${item.id} ${band.name} has a source without an https URL`)
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(band.checked ?? '')) {
              errors.push(`${label} ${item.id} ${band.name} has a source without a check date`)
            }
          }
        }
        if (item.source && item.bands.some((band) => band.source)) {
          errors.push(`${label} ${item.id} has a source on the item and on its bands`)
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

    if (place.expense) {
      if (place.kind === 'trek') errors.push(`${label} is a trek with an expense section`)
      if ((place.expense.text ?? '').length <= 40) errors.push(`${label} expense needs more text`)
      if ((place.expense.sources ?? []).length === 0) errors.push(`${label} expense has no sources`)
      for (const source of place.expense.sources ?? []) {
        if ((source.title ?? '').length <= 3) errors.push(`${label} has an expense source without a title`)
        if (!/^https:\/\//.test(source.url ?? '')) errors.push(`${label} has an expense source that is not https`)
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

function wordmarkHtml(tag = 'p') {
  return `<${tag} class="wordmark"><a href="/"><img class="marque" src="/logo-mark.png" alt="" width="32" height="32" /><span>CostThere</span></a></${tag}>`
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

function joinWithAnd(parts) {
  if (parts.length <= 1) return parts.join('')
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`
  return `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}`
}

function countryAverageSentence(cities, country) {
  const parts = COMPARE_ITEM_IDS.map((id) => {
    const amounts = cities.flatMap((city) => {
      const item = compareItem(city, id)
      return item ? [midpoint(item)] : []
    })
    if (amounts.length === 0) throw new Error(`Missing ${id} in every compared city`)
    const mean = amounts.reduce((sum, value) => sum + value, 0) / amounts.length
    return `${formatAmount(roundTo(mean, country.minorUnits), country)} for ${id}`
  })
  return `The country average is ${joinWithAnd(parts)}.`
}

const placeKey = (place) => `${place.countrySlug}/${place.slug}`

// The cheapest of these cities by site rank, the order the country hub lists.
function cheapestCities(cities, ranking) {
  const keys = new Set(cities.map(placeKey))
  const rows = ranking.filter((row) => keys.has(placeKey(row.city)))
  if (rows.length === 0) return []
  const lowest = Math.min(...rows.map((row) => row.index))
  return rows
    .filter((row) => row.index <= lowest * (1 + 1e-9))
    .map((row) => row.city)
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

function placeIntroScript() {
  return `<script>
(function () {
  var root = document.querySelector('.place-intro')
  if (!root) return
  var body = document.getElementById('place-intro')
  var button = root.querySelector('.place-intro-toggle')
  if (!body || !button) return
  var raw = getComputedStyle(root).getPropertyValue('--intro-clip').trim()
  var amount = parseFloat(raw)
  var clip = 100
  if (isFinite(amount)) {
    clip = raw.slice(-3) === 'rem' ? amount * parseFloat(getComputedStyle(document.documentElement).fontSize) : amount
  }
  if (!(body.scrollHeight > clip + 12)) {
    root.classList.remove('is-collapsed')
    return
  }
  button.hidden = false
  button.addEventListener('click', function () {
    var open = !root.classList.contains('is-open')
    root.classList.toggle('is-open', open)
    root.classList.toggle('is-collapsed', !open)
    button.setAttribute('aria-expanded', open ? 'true' : 'false')
    button.textContent = open ? 'Show less' : 'Show more'
  })
})()
</script>`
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

function renderComparison(place, country, cities, ranking) {
  if (place.kind === 'trek' || cities.length === 0) return ''
  const cheapest = cheapestCities(cities, ranking)
  const cheapestNote =
    cheapest.length === 0
      ? ''
      : `\n        <p class="guide-note">${cheapestSentence(cheapest, place)}</p>`
  return `      <section aria-label="Comparison">
        <p class="guide-note">${escapeHtml(countryAverageSentence(cities, country))}</p>${cheapestNote}
      </section>`
}

function readFallbackRates(root) {
  return fs.readFileSync(path.join(root, 'src/features/rates/fallback-rates.ts'), 'utf8')
}

// The converter's saved fallback rates, as units of each currency per dollar.
// Tests render with these so their dollar figures do not move from day to day.
export function loadReferenceRates(root) {
  const source = readFallbackRates(root)
  const rates = { USD: 1 }
  for (const match of source.matchAll(/^\s*([a-z]{3}): ([\d.]+),?$/gm)) rates[match[1].toUpperCase()] = Number(match[2])
  return rates
}

export function referenceUsdRates(root) {
  const match = readFallbackRates(root).match(/^\s*date: '(\d{4}-\d{2}-\d{2})',?$/m)
  if (!match) throw new Error('No date on the fallback rates')
  return { date: match[1], rates: loadReferenceRates(root) }
}

// The day's rates for a build. Without the network the build still runs, on
// the fallback rates, and every page names their date.
export async function buildUsdRates(root, catalogue, { fetchFn, warn = console.warn } = {}) {
  const currencies = [...new Set(catalogue.countries.map((country) => country.currency))]
  try {
    return await fetchUsdRates(currencies, { fetchFn })
  } catch (error) {
    const fallback = referenceUsdRates(root)
    warn(`Could not fetch the day's dollar rates (${error.message}). Using the fallback rates of ${fallback.date}.`)
    return fallback
  }
}

const COMPARE_ITEM_WORDS = { coffee: 'a coffee', lunch: 'a casual lunch', beer: 'a local beer', dinner: 'a typical dinner' }

function ordinal(value) {
  const tens = value % 100
  if (tens >= 11 && tens <= 13) return `${value}th`
  return `${value}${{ 1: 'st', 2: 'nd', 3: 'rd' }[value % 10] ?? 'th'}`
}

function relativeWords(index) {
  const percent = Math.round(Math.abs(index - 1) * 100)
  if (percent < 5) return 'at about the level of'
  return `about ${percent}% ${index > 1 ? 'above' : 'below'}`
}

function rankPhrase(rank, total) {
  if (rank === 1) return 'the most expensive'
  if (rank === total) return 'the cheapest'
  if (rank <= total / 2) return `the ${ordinal(rank)} most expensive`
  const fromBottom = total - rank + 1
  return fromBottom === 2 ? 'the second cheapest' : `the ${ordinal(fromBottom)} cheapest`
}

export function expenseRankSentences(place, ranking) {
  const total = ranking.length
  const entry = ranking.find((row) => row.city.slug === place.slug && row.city.countrySlug === place.countrySlug)
  if (!entry) return []
  const basket = joinWithAnd(entry.ids.map((id) => COMPARE_ITEM_WORDS[id]))
  const partial = entry.ids.length < COMPARE_ITEM_IDS.length ? ', the everyday items its guide prices' : ''
  const sentences = [
    `Of the ${total} cities on CostThere, ${place.name} is ${rankPhrase(entry.rank, total)} for everyday spending. ` +
      `Prices for ${basket}${partial} run ${relativeWords(entry.index)} the typical city on the site.`,
  ]
  const domestic = ranking.filter((row) => row.city.countrySlug === place.countrySlug)
  if (domestic.length > 1) {
    const position = domestic.findIndex((row) => row === entry) + 1
    sentences.push(`Within its own country it is ${rankPhrase(position, domestic.length)} of ${domestic.length}.`)
  }
  return sentences
}

function expenseMeter(place, ranking) {
  const entry = ranking.find((row) => row.city.slug === place.slug && row.city.countrySlug === place.countrySlug)
  if (!entry || ranking.length < 2) return ''
  const max = Math.log(ranking[0].index)
  const min = Math.log(ranking.at(-1).index)
  const share = max === min ? 50 : Math.round(((Math.log(entry.index) - min) / (max - min)) * 100)
  const cheapest = ranking.at(-1).city
  const dearest = ranking[0].city
  return `        <div class="expense-meter" role="img" aria-label="${escapeHtml(`${place.name} ranks ${entry.rank} of ${ranking.length} cities, where 1 is the most expensive`)}">
          <div class="expense-meter-track">${ranking
            .map((row) => {
              const at = max === min ? 50 : Math.round(((Math.log(row.index) - min) / (max - min)) * 100)
              const here = row === entry ? ' is-here' : ''
              return `<span class="expense-meter-dot${here}" style="left:${at}%"></span>`
            })
            .join('')}<span class="expense-meter-pin${share < 15 ? ' is-start' : share > 85 ? ' is-end' : ''}" style="left:${share}%">${escapeHtml(place.name)}</span></div>
          <div class="expense-meter-ends"><span>Cheapest: ${cityLabel(cheapest, place)}</span><span>Priciest: ${cityLabel(dearest, place)}</span></div>
        </div>`
}

export function renderExpense(place, ranking) {
  if (place.kind === 'trek') return ''
  const sentences = expenseRankSentences(place, ranking)
  if (!place.expense && sentences.length === 0) return ''
  const research = place.expense
    ? `\n        <p class="guide-note">${escapeHtml(place.expense.text)}</p>`
    : ''
  const rank = sentences.length
    ? `\n        <p class="guide-note">${escapeHtml(sentences.join(' '))}</p>\n${expenseMeter(place, ranking)}`
    : ''
  const sources = place.expense?.sources?.length
    ? `\n        <p class="guide-note expense-sources">Sources: ${place.expense.sources
        .map((source) => `<a href="${escapeHtml(source.url)}">${escapeHtml(source.title)}</a>`)
        .join(', ')}. Site ranking uses the guide prices above at reference exchange rates.</p>`
    : sentences.length
      ? `\n        <p class="guide-note expense-sources">Site ranking uses the guide prices above at reference exchange rates.</p>`
      : ''
  return `      <section class="place-expense" aria-labelledby="place-expense-heading">
        <h2 id="place-expense-heading">How expensive is ${escapeHtml(place.name)}?</h2>${research}${rank}${sources}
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

// Sourced answers that are not prices: where the ATMs are, whether cards
// work, how a lift pass is cheaper. Each sentence shows its own source.
export function renderFacts(place) {
  const topics = Object.keys(FACT_TOPICS).filter((topic) => (place.facts ?? []).some((fact) => fact.topic === topic))
  return topics
    .map((topic) => {
      const facts = place.facts.filter((fact) => fact.topic === topic)
      const heading = factHeading(topic, place.name)
      return `
      <section class="place-facts" aria-label="${escapeHtml(heading)}">
        <h2>${escapeHtml(heading)}</h2>
${facts
  .map(
    (fact) => `        <div class="place-fact">
          <p class="guide-note">${escapeHtml(fact.text)}</p>${sourceLine({ ...fact, check: 'verified' }, '          ')}
        </div>`,
  )
  .join('\n')}
      </section>`
    })
    .join('')
}

// Every price that carries its own check: an item, or each band quoted from its own page.
function checkedPrices(place) {
  return (place.items ?? []).flatMap((item) => [item, ...(item.bands ?? []).flatMap((band) => [band, ...(band.points ?? [])])])
}

export function latestCheck(place) {
  return [...checkedPrices(place), ...(place.facts ?? [])].map((entry) => entry.checked).filter(Boolean).sort().at(-1) ?? null
}

// An item is traced when it names its source, or when every band names its own
// page or the restaurants it spans.
export function isBandTraced(band) {
  if (band.points?.length) return band.points.every((point) => point.source && point.checked)
  return Boolean(band.source && band.checked)
}

export function isTraced(item) {
  if (item.source && item.checked) return true
  return Boolean(item.bands?.length) && item.bands.every(isBandTraced)
}

export function verifiedSentence(place) {
  const source = joinSourceTitles(place.sources.map((entry) => entry.title))
  const items = place.items ?? []
  const traced = items.filter(isTraced)
  if (traced.length === 0) {
    return `Prices gathered from ${source} in ${reviewLabel(place.reviewDate)}. They have not been through the quoted-line check yet.`
  }
  const latest = checkedLabel(latestCheck(place))
  const untraced = items.length - traced.length
  const rest = untraced > 0 ? ` ${untraced === 1 ? 'One price has' : `${untraced} prices have`} not been through that check yet.` : ''
  return `Each price names the page it was quoted from and the date that quote was last re-fetched, most recently ${latest}.${rest}`
}

export function placeHeading(place) {
  return place.kind === 'trek' ? `Prices for ${place.name}` : `Prices in ${place.name}`
}

export function placeLede(place, country) {
  if (place.answer) return place.answer
  const where = place.kind === 'trek' ? 'for' : 'in'
  return `Typical prices ${where} ${place.name}, ${country.name}, sources checked ${reviewLabel(place.reviewDate)}.`
}

const META_LIMIT = 160
const META_ITEMS = [
  ['package', 'organised trek'],
  ['ski-pass', 'day ski pass'],
  ['coffee', 'coffee'],
  ['lunch', 'lunch'],
  ['meal', 'meal'],
  ['beer', 'beer'],
  ['dinner', 'dinner'],
  ['taxi', 'short taxi'],
  ['entrance', 'Machu Picchu entry'],
  ['tip', 'crew tips'],
]

function metaNumber(value, country) {
  return new Intl.NumberFormat('en-GB', {
    maximumFractionDigits: Number.isInteger(value) ? 0 : country.minorUnits,
  }).format(value)
}

function metaSpan(span, country) {
  if (span.low === span.high) return metaNumber(span.low, country)
  return `${metaNumber(span.low, country)}–${metaNumber(span.high, country)}`
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function firstSentence(text) {
  if (!text) return ''
  return text.split(/(?<=[.!?])\s+(?=[A-Z])/)[0].trim()
}

function relativeCost(index, average) {
  const percent = Math.round(Math.abs(index - 1) * 100)
  if (percent < 5) return `close to our ${average} average`
  return `${percent}% ${index > 1 ? 'above' : 'below'} our ${average} average`
}

// Builds "[<intro>] <name> is <relative>. <prices>.", adding the intro only
// when it fits and then as many prices as the limit allows.
function composeMeta({ name, relative, intro, prices, pricesLead = '', minPrices = 3 }) {
  const priceText = (count) => {
    const list = prices.slice(0, count).join(', ')
    return pricesLead ? `${pricesLead} ${list}.` : `${capitalise(list)}.`
  }
  const opening = (withIntro) => {
    const lead = relative ? `${name} is ${relative}.` : ''
    return [withIntro ? intro : '', lead].filter(Boolean).join(' ')
  }
  const build = (count, withIntro) => [opening(withIntro), priceText(count)].filter(Boolean).join(' ')
  const base = Math.min(minPrices, prices.length)
  const withIntro = Boolean(intro) && build(base, true).length <= META_LIMIT
  let count = base
  while (count < prices.length && build(count + 1, withIntro).length <= META_LIMIT) count += 1
  return build(count, withIntro)
}

let defaultRanking
function catalogueRanking() {
  defaultRanking ??= siteExpenseIndex(loadCatalogue(repoRoot), loadReferenceRates(repoRoot))
  return defaultRanking
}

function sentenceCaseLabel(label, place) {
  const first = label.split(' ')[0]
  if (place.name.split(' ').includes(first)) return label
  return label.charAt(0).toLowerCase() + label.slice(1)
}

export function placeYear(place) {
  return place.reviewDate.slice(0, 4)
}

function placeTopic(place) {
  const ids = new Set(place.items.map((item) => item.id))
  if (place.kind === 'trek') return ids.has('package') ? 'Tours, Food & Fees' : 'Food, Tips & Extras'
  if (ids.has('ski-pass')) return 'Ski Pass, Food & Drink'
  return ids.has('taxi') ? 'Food, Drink & Taxis' : 'Food & Drink'
}

export function placeTitle(place, country) {
  const year = placeYear(place)
  const topic = placeTopic(place)
  if (place.kind === 'trek') return `${place.name} Costs ${year}: ${topic} | CostThere`
  return `${place.name}, ${country.name} Prices ${year}: ${topic} | CostThere`
}

export function placeMetaDescription(place, country, ranking = catalogueRanking()) {
  const byId = new Map(place.items.map((item) => [item.id, item]))
  const named = new Map(META_ITEMS)
  const picked = [
    ...META_ITEMS.map(([id]) => byId.get(id)).filter(Boolean),
    ...(place.kind === 'trek' ? place.items.filter((item) => !named.has(item.id)) : []),
  ]
  const prices = picked.map(
    (item) => `${named.get(item.id) ?? sentenceCaseLabel(item.label, place)} ${metaSpan(pricedSpan(item), country)}`,
  )
  const entry = ranking.find((row) => row.city.slug === place.slug && row.city.countrySlug === place.countrySlug)
  if (!entry) return composeMeta({ name: place.name, prices, pricesLead: `${place.name} costs:` })
  const domestic = ranking.filter((row) => row.city.countrySlug === place.countrySlug)
  const countryIndex = geometricMean(domestic.map((row) => row.index))
  return composeMeta({
    name: place.name,
    relative: relativeCost(entry.index / countryIndex, country.name),
    intro: firstSentence(place.answer),
    prices,
  })
}

function countryYear(places) {
  return places.map((place) => placeYear(place)).sort().at(-1)
}

export function countryTitle(country, places) {
  return `${country.name} Prices ${countryYear(places)}: Food, Drink & Taxis in ${places.length} Places | CostThere`
}

export function countryMetaDescription(country, places, ranking = catalogueRanking()) {
  const cities = places.filter((place) => place.kind === 'city')
  const prices = countryAverages(cities).map(
    ({ id, amount }) => `${id} ${metaNumber(roundForMeta(amount), country)}`,
  )
  const rows = ranking.filter((row) => row.city.countrySlug === country.slug)
  const relative = rows.length
    ? relativeCost(geometricMean(rows.map((row) => row.index)), 'overall')
    : ''
  const names = [...places].sort((a, b) => a.name.localeCompare(b.name, 'en')).map((place) => place.name)
  const intro = `Price guides for ${names.slice(0, 3).join(', ')}${names.length > 3 ? ' and more' : ''}.`
  const core = composeMeta({ name: country.name, relative, prices, pricesLead: 'Averages:', minPrices: 4 })
  return `${core} ${intro}`.length <= META_LIMIT ? `${core} ${intro}` : core
}

export function countryShellHtml(
  indexHtml,
  { country, places, siteUrl, usdRates = referenceUsdRates(repoRoot), ranking = catalogueRanking() },
) {
  const title = countryTitle(country, places)
  const description = countryMetaDescription(country, places, ranking)
  const canonical = `${siteUrl}/${country.slug}`
  const titleTag = /<title>[^<]*<\/title>/
  const descriptionTag = /<meta\s+name="description"\s+content="[^"]*"\s*\/>/
  if (!titleTag.test(indexHtml)) throw new Error('App shell has no title')
  if (!descriptionTag.test(indexHtml)) throw new Error('App shell has no description')
  const head = [
    `<title>${escapeHtml(title)}</title>`,
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="en_GB" />`,
    jsonLdScript(countryJsonLd(country, places, siteUrl, canonical)),
    usdRatesScript(usdRates),
  ].join('\n    ')
  const root = '<div id="root"></div>'
  if (!indexHtml.includes(root)) throw new Error('App shell has no empty root')
  return indexHtml
    .replace(descriptionTag, `<meta name="description" content="${escapeHtml(description)}" />`)
    .replace(titleTag, head)
    .replace(/<html lang="en-GB" data-country="[^"]*">/, `<html lang="en-GB" data-country="${escapeHtml(country.slug)}">`)
    .replace(root, `<div id="root">${countryHubBodyHtml(country, places, { ranking, usdRates })}</div>`)
}

function countryJsonLd(country, places, siteUrl, canonical) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'CostThere', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: country.name, item: canonical },
        ],
      },
      {
        '@type': 'ItemList',
        name: `Price guides in ${country.name}`,
        itemListElement: orderedPlaces(places, country.slug).map((place, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: `${place.name} prices`,
          url: `${siteUrl}/${place.countrySlug}/${place.slug}`,
        })),
      },
    ],
  }
}

// The hub is a React page. This static copy is what a crawler reads before
// any script runs, and React replaces it when the app mounts. The priced
// sections come from country-hub.mjs, which the React hub renders too.
export function countryHubBodyHtml(country, places, options = {}) {
  const usdRates = options.usdRates ?? referenceUsdRates(repoRoot)
  const sections = countryHubSections(country, places, {
    ranking: options.ranking ?? catalogueRanking(),
    rates: usdRates.rates,
    rateDate: usdRates.date,
  })
  const links = orderedPlaces(places, country.slug)
    .map(
      (place) =>
        `            <li><a href="/${escapeHtml(place.countrySlug)}/${escapeHtml(place.slug)}">${escapeHtml(place.name)}</a></li>`,
    )
    .join('\n')
  const priced = [sections.prices, sections.comparison, sections.skiResorts].filter(Boolean).join('\n')
  return `
    <main class="app-shell" data-country="${escapeHtml(country.slug)}">
      <header class="masthead home-masthead">
        ${wordmarkHtml()}
      </header>
      <h1 class="place-title">Prices in ${escapeHtml(country.name)}</h1>
${sections.answer}
      <p class="guide-note">${escapeHtml(
        `${country.name} uses the ${country.currencyName} (${country.currency}). Each city has a price guide of typical local prices so you can judge a quote, and a converter to see specific prices in your home currency.`,
      )}</p>
${priced}
      <section class="country-hub">
        <h2>Select a city</h2>
        <nav aria-label="City price guides">
          <ul class="city-guides">
${links}
          </ul>
        </nav>
      </section>
    </main>
  `
}

export function placeCanonical(place, siteUrl) {
  return `${siteUrl}/${place.countrySlug}/${place.slug}`
}

export function homeJsonLd(origin, description) {
  const url = `${origin}/`
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${url}#organization`,
        name: 'CostThere',
        url,
        logo: `${origin}/apple-touch-icon.png`,
      },
      {
        '@type': 'WebSite',
        '@id': `${url}#website`,
        name: 'CostThere',
        url,
        description,
        inLanguage: 'en-GB',
        publisher: { '@id': `${url}#organization` },
      },
    ],
  }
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

export function guideItems(place) {
  if (!place.groups?.length) return place.items
  const byId = new Map(place.items.map((item) => [item.id, item]))
  const tours = (group) => group.items.every((id) => id.startsWith('tour-'))
  const ordered = [...place.groups.filter((group) => !tours(group)), ...place.groups.filter(tours)]
  return ordered.flatMap((group) => group.items.map((id) => byId.get(id)))
}

function ldOffer(name, low, high, description, currency) {
  return {
    '@type': 'AggregateOffer',
    name,
    priceCurrency: currency,
    lowPrice: low,
    highPrice: high,
    description,
  }
}

function itemLdOffers(item, place, country) {
  if (item.bands) {
    return orderedBands(item).map((band) =>
      ldOffer(
        `${item.label} (${BAND_LABEL[band.name]}) in ${place.name}`,
        band.low,
        band.high,
        band.buys,
        country.currency,
      ),
    )
  }
  return [ldOffer(`${item.label} in ${place.name}`, item.low, item.high, item.context, country.currency)]
}

export function placeOffer(place, country) {
  if (!place.offerLink || !country.offer) return null
  return { ...country.offer, countryName: country.name, link: place.offerLink }
}

export function renderPlacePage({
  place,
  country,
  siblings,
  siteUrl,
  stylesheetHref,
  converterTags,
  cities,
  ranking = catalogueRanking(),
}) {
  const catalogue = loadCatalogue(repoRoot)
  const comparisonCities = (cities ?? catalogue.places.filter((entry) => entry.countrySlug === country.slug)).filter(
    (entry) => entry.kind === 'city',
  )
  const canonical = placeCanonical(place, siteUrl)
  const heading = placeHeading(place)
  const lede = placeLede(place, country)
  const title = placeTitle(place, country)
  const description = placeMetaDescription(place, country, ranking)
  const placeType = place.kind === 'trek' ? 'TouristAttraction' : 'City'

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
    itemListElement: guideItems(place).flatMap((item) => itemLdOffers(item, place, country)).map((item, index) => ({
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
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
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
    <main class="app-shell place-shell guide-column">
      <header class="masthead home-masthead">
        ${wordmarkHtml()}
${homeMenuHtml(catalogue.countries)}
      </header>
      <h1 class="place-title">${escapeHtml(heading)}</h1>
      <div class="place-intro is-collapsed">
        <div class="place-intro-body" id="place-intro">
          <p class="guide-note">${escapeHtml(lede)}</p>
${renderComparison(place, country, comparisonCities, ranking)}
${renderBrief(place)}
          <p class="guide-note">${escapeHtml(orientationSentence(place, country))}</p>
        </div>
        <button type="button" class="place-intro-toggle" hidden aria-expanded="false" aria-controls="place-intro">Show more</button>
      </div>
      ${placeIntroScript()}
      <div id="place-picker"></div>
${renderGuideSection(place, country, { spend: true, offer: placeOffer(place, country) })}
${renderTours(place)}      <div id="daily-spend"></div>
${renderExpense(place, ranking)}${renderFacts(place)}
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
      name: 'Budget the whole trip',
      className: '',
      icon: lucideSvg(
        '<path d="M9 17H7A5 5 0 0 1 7 7h2" /><path d="M15 7h2a5 5 0 1 1 0 10h-2" /><line x1="8" x2="16" y1="12" y2="12" />',
      ),
      descriptionHtml: 'One total across every stop, so you can save for the parts that matter most. Send it to everyone going.',
      href: '/trip/new',
      cta: 'Plan my trip',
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

function priceCloudMark(icon) {
  if (icon.endsWith('.png')) {
    return `<img src="/${icon}" alt="" width="40" height="40">`
  }
  return icon
}

function priceCloudsHtml() {
  const clouds = [
    ['coffee-paris', 'near', 'coffee.png', 'Coffee', 'Paris', '€4', '4', 'EUR'],
    ['coffee-bogota', 'near', 'coffee.png', 'Coffee', 'Bogotá', 'COP 8,700', '8700', 'COP'],
    ['beer', 'far', 'beer.png', 'Beer', 'Cusco', 'S/8', '8', 'PEN'],
    ['taxi', 'far', 'taxi.png', 'Taxi', 'Cartagena', 'COP 15,000', '15000', 'COP'],
    ['pho', 'far', '🍜', 'Pho', 'Hanoi', '₫45,000', '45000', 'VND'],
    ['onigiri', 'far', '🍙', 'Onigiri', 'Tokyo', '¥180', '180', 'JPY'],
  ]
  return clouds
    .map(
      ([id, depth, icon, name, city, price, amount, currency]) => `          <div class="price-cloud price-cloud--${id} price-cloud--${depth}" data-cloud-amount="${escapeHtml(amount)}" data-cloud-currency="${escapeHtml(currency)}">
            <span class="price-cloud-emoji">${priceCloudMark(icon)}</span>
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
            <a class="home-menu-minor" href="${PRIVACY_PATH}">Privacy and cookies</a>
          </nav>
        </div>`
}

function homeCountryMenuHtml() {
  return `        <div class="home-country">
          <button type="button" class="home-country-trigger" id="home-country-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="home-country-menu">Pick a country to get started</button>
          <ul class="home-country-menu" id="home-country-menu" role="listbox" aria-labelledby="home-country-trigger" hidden>
            <li><a class="home-country-option home-country-option--colombia" href="/colombia" role="option"><span class="home-country-flag" aria-hidden="true"></span>Colombia</a></li>
            <li><a class="home-country-option home-country-option--japan" href="/japan" role="option"><span class="home-country-flag" aria-hidden="true"></span>Japan</a></li>
            <li><a class="home-country-option home-country-option--peru" href="/peru" role="option"><span class="home-country-flag" aria-hidden="true"></span>Peru</a></li>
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
    'Local prices for coffee, lunch, taxis and dinner in Colombia, Japan and Peru, in pesos, yen and soles, so you can plan spending money and judge a quote.'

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
    <meta property="og:title" content="Know what things cost before you get there" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(`${origin}/`)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="CostThere" />
    <meta property="og:locale" content="en_GB" />
    ${jsonLdScript(homeJsonLd(origin, description))}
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

// A page changes when one of its quotes is re-fetched, not when a month turns.
export function placeLastmod(place) {
  return latestCheck(place) ?? `${place.reviewDate}-01`
}

export function renderSitemap({ countries, places }, siteUrl) {
  const origin = siteUrl.replace(/\/$/, '')
  const countryUrls = [...countries]
    .sort((a, b) => a.slug.localeCompare(b.slug, 'en'))
    .map((country) => {
      const lastmod = places
        .filter((place) => place.countrySlug === country.slug)
        .map((place) => placeLastmod(place))
        .sort()
        .at(-1)
      return `  <url><loc>${escapeHtml(`${origin}/${country.slug}`)}</loc><lastmod>${lastmod}</lastmod></url>`
    })
  const placeUrls = places.map((place) => {
    const loc = placeCanonical(place, siteUrl)
    return `  <url><loc>${escapeHtml(loc)}</loc><lastmod>${placeLastmod(place)}</lastmod></url>`
  })
  const homeUrl = `  <url><loc>${escapeHtml(`${origin}/`)}</loc></url>`
  const privacyUrl = `  <url><loc>${escapeHtml(`${origin}${PRIVACY_PATH}`)}</loc><lastmod>${PRIVACY_UPDATED}</lastmod></url>`
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[homeUrl, ...countryUrls, ...placeUrls, privacyUrl].join('\n')}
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

export const PRIVACY_PATH = '/privacy'
// The day the privacy page last changed in substance. The sitemap carries it.
export const PRIVACY_UPDATED = '2026-12-04'
export const KLOOK_PRIVACY_URL = 'https://www.klook.com/en-GB/policy/'

// What the site keeps in the visitor's browser. A test holds these keys to the
// ones the app reads and writes.
const BROWSER_STORAGE = [
  ['Your home currency.', 'trip-money-home-currency'],
  ['Your saved trip: its stops and dates.', 'trip-money.colombia-trip.v1'],
  ['What you add to a day’s spending on a place page.', 'trip-money.daily-spend.v1'],
  ['The last exchange rates fetched, so the converter works without a signal.', 'trip-money-rates'],
]

// The cookies Klook's iframe set once the tours ticket was tapped, read from a
// browser on 4 December 2026. Chrome caps a cookie's life at 400 days.
const KLOOK_COOKIES = [
  ['_ga', 'Google Analytics, for Klook', '13 months'],
  ['_gid', 'Google Analytics, for Klook', '24 hours'],
  ['_gat_…', 'Google Analytics, for Klook', '1 minute'],
  ['kepler_id', 'Klook', '13 months'],
  ['__cf_bm', 'Cloudflare security, for Klook', '30 minutes'],
  ['_cfuvid', 'Cloudflare security, for Klook', 'Until you close the browser'],
]

function longDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return `${day} ${MONTHS[month - 1]} ${year}`
}

export function renderPrivacyPage({ catalogue, stylesheetHref, siteUrl, menuScriptHref = '/src/site-menu.ts' }) {
  const canonical = `${siteUrl.replace(/\/$/, '')}${PRIVACY_PATH}`
  const title = 'Privacy and cookies | CostThere'
  const description =
    'CostThere sets no cookies of its own and has no accounts. What the site keeps on your phone, and the partner cookies that load only when you ask.'
  const storage = BROWSER_STORAGE.map(
    ([what, key]) => `          <li>${escapeHtml(what)} <code>${escapeHtml(key)}</code></li>`,
  ).join('\n')
  const cookies = KLOOK_COOKIES.map(
    ([name, owner, life]) =>
      `            <tr><th scope="row"><code>${escapeHtml(name)}</code></th><td>${escapeHtml(owner)}</td><td>${escapeHtml(life)}</td></tr>`,
  ).join('\n')

  return `<!doctype html>
<html lang="en-GB">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#003893" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta property="og:title" content="Privacy and cookies" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="CostThere" />
    <meta property="og:locale" content="en_GB" />
    <link rel="stylesheet" href="${escapeHtml(stylesheetHref)}" />
  </head>
  <body>
    <main class="app-shell place-shell privacy">
      <header class="masthead home-masthead">
        ${wordmarkHtml()}
${homeMenuHtml(catalogue.countries)}
      </header>
      <h1 class="place-title">Privacy and cookies</h1>
      <p class="privacy-lede">CostThere sets no cookies of its own and has no accounts. The only cookies come from Klook, and only after you tap to see its activities and tours.</p>
      <p class="privacy-updated">Updated <time datetime="${PRIVACY_UPDATED}">${longDate(PRIVACY_UPDATED)}</time>.</p>

      <section aria-labelledby="privacy-phone">
        <h2 id="privacy-phone">What stays on your phone</h2>
        <p>The site keeps a few things in your browser, so it opens the way you left it:</p>
        <ul class="privacy-list">
${storage}
        </ul>
        <p>A service worker also keeps a copy of the site’s code and the latest exchange rates, so it works offline.</p>
        <p>CostThere has no server that collects any of this, and clearing this site’s data in your browser settings removes it. The one exception is a trip: its stops and dates are written into the trip page’s web address, so they travel with that link, and anyone you send it to can see them.</p>
      </section>

      <section aria-labelledby="privacy-rates">
        <h2 id="privacy-rates">Exchange rates</h2>
        <p>The converter fetches the day’s rates from Frankfurter, a free public service at <code>api.frankfurter.dev</code>. The request asks for rates and nothing else, though like any web request it carries your IP address.</p>
      </section>

      <section aria-labelledby="privacy-visits">
        <h2 id="privacy-visits">Counting visits</h2>
        <p>Guide and trip pages load Cloudflare Web Analytics, which counts visits without cookies and stores nothing in your browser.</p>
      </section>

      <section aria-labelledby="privacy-esim">
        <h2 id="privacy-esim">eSIM links</h2>
        <p>The Compare plans card links to Airalo through Travelpayouts (<code>tpo.lv</code>), a partner network. It is a plain link, so nothing loads until you follow it. When you do, Travelpayouts records the click, so that a purchase can be credited to CostThere, and sends you on to Airalo.</p>
      </section>

      <section id="klook" aria-labelledby="privacy-klook">
        <h2 id="privacy-klook">Activities and tours from Klook</h2>
        <p>Some place pages have a card that says “Show activities and tours in” and the place’s name. Nothing from Klook or Travelpayouts loads until you tap it. The card says that Klook may set cookies, so tapping it is your go-ahead. The choice is not remembered: each page asks again.</p>
        <p>After the tap, Klook’s listings load in a frame from <code>klook.com</code>, which sets these cookies. They belong to <code>klook.com</code>, so CostThere cannot read them.</p>
        <table class="privacy-cookies">
          <caption class="sr-only">Cookies set by Klook’s frame</caption>
          <thead>
            <tr><th scope="col">Cookie</th><th scope="col">Set for</th><th scope="col">Lasts</th></tr>
          </thead>
          <tbody>
${cookies}
          </tbody>
        </table>
        <p>Klook’s frame also tells Google Analytics which CostThere page it appeared on, and Travelpayouts receives a request at <code>tpo.gg</code> with that page’s address. If you book, Klook may pay CostThere a commission.</p>
        <p><a href="${KLOOK_PRIVACY_URL}">Read Klook’s privacy policy</a></p>
      </section>

      <section aria-labelledby="privacy-banner">
        <h2 id="privacy-banner">Why there is no cookie banner</h2>
        <p>Nothing that needs your consent loads until you ask for it. CostThere’s own pages set no cookies, and Klook’s arrive only after you tap a card that says so. A banner on every page would ask about cookies that are not there.</p>
      </section>
    </main>
    <script type="module" src="${escapeHtml(menuScriptHref)}"></script>
  </body>
</html>
`
}

export function serveRewrites(slugs) {
  const hubs = [...(slugs ?? loadCatalogue(repoRoot).countries.map((country) => country.slug))].sort((a, b) =>
    a.localeCompare(b, 'en'),
  )
  return [
    ...hubs.map((slug) => ({ source: `/${slug}`, destination: `/${slug}/index.html` })),
    { source: '/trip', destination: '/trip/index.html' },
    { source: '/trip/new', destination: '/trip/index.html' },
    { source: '/', destination: '/home.html' },
  ]
}

export function stylesheetHrefFromIndex(html) {
  const tag = html.match(/<link[^>]*rel="stylesheet"[^>]*>/)
  const href = tag?.[0].match(/href="([^"]+)"/)
  if (!href) throw new Error('Built index.html has no stylesheet link')
  return href[1]
}

export function renderDist({ root, siteUrl = DEFAULT_SITE_URL, usdRates = referenceUsdRates(root) } = {}) {
  const catalogue = loadCatalogue(root)
  validateCatalogue(catalogue)
  const ranking = siteExpenseIndex(catalogue, usdRates.rates)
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
    const html = renderPlacePage({ place, country, siblings, siteUrl: origin, stylesheetHref, converterTags, ranking })
    const dir = path.join(dist, place.countrySlug, place.slug)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'index.html'), html)
  }

  for (const country of catalogue.countries) {
    const places = catalogue.places.filter((place) => place.countrySlug === country.slug)
    const dir = path.join(dist, country.slug)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'index.html'), countryShellHtml(indexHtml, { country, places, siteUrl: origin, usdRates, ranking }))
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
  const usdRates = await buildUsdRates(repoRoot, loadCatalogue(repoRoot))
  console.log(`Dollar figures at the rates of ${usdRates.date}.`)
  renderDist({ root: repoRoot, siteUrl: process.env.SITE_URL || DEFAULT_SITE_URL, usdRates })
}
