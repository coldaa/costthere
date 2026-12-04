// The priced sections of a country hub, as HTML. The build writes them into the
// static hub and the React hub renders the same strings, so a crawler and a
// traveller read the same page. Everything here is calculated from the
// catalogue: no figure on the hub is typed by hand.
import { checkedLabel, escapeHtml, itemMark } from './guide-html.mjs'
import {
  COMPARE_ITEM_IDS,
  compareItem,
  geometricMean,
  isSkiResort,
  midpoint,
  pricedSpan,
  roundForDisplay,
  toUsd,
} from './price-index.mjs'

// Meals first: "how much is a meal in Peru" is the question people search.
const FOOD_ITEMS = [
  { id: 'lunch', label: 'Casual lunch', words: 'a casual lunch' },
  { id: 'dinner', label: 'Typical dinner', words: 'a typical dinner' },
  { id: 'coffee', label: 'Coffee', words: 'a coffee' },
  { id: 'beer', label: 'Local beer', words: 'a local beer' },
  // Trail and refill water are priced differently, so only bottled water is averaged.
  { id: 'water', label: 'Bottled water', words: 'bottled water', match: (item) => item.label === 'Bottled water' },
]

const SKI_ROWS = [
  { id: 'ski-pass', label: 'Adult day pass' },
  { id: 'ski-pass-child', label: 'Child day pass' },
  { id: 'ski-rental', label: 'Ski hire, one day' },
  { id: 'lunch', label: 'Casual lunch' },
]

const BASKET_WORDS = { coffee: 'Coffee', lunch: 'lunch', beer: 'beer', dinner: 'dinner' }

const USD_CENTS = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const USD_WHOLE = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

// Cents where they matter: US$3.24 for a coffee, US$29 for a dinner.
export function formatUsd(value) {
  return value >= 20 ? USD_WHOLE.format(Math.round(value)) : USD_CENTS.format(value)
}

function joinWithAnd(parts) {
  if (parts.length <= 1) return parts.join('')
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`
  return `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)}`
}

function placeLink(place) {
  return `<a href="/${escapeHtml(place.countrySlug)}/${escapeHtml(place.slug)}">${escapeHtml(place.name)}</a>`
}

// Whole amounts without decimals: S/ 41, not S/ 41.00.
function formatLocal(value, country) {
  const digits = Number.isInteger(value) ? 0 : country.minorUnits
  const number = new Intl.NumberFormat('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  // A no-break space, so an amount never wraps between symbol and number.
  return `${country.symbol}\u00a0${number.format(value)}`
}

function local(amount, country) {
  return escapeHtml(formatLocal(roundForDisplay(amount), country))
}

function localRange(low, high, country) {
  if (low === high) return local(low, country)
  return `${local(low, country)} to ${local(high, country).slice(escapeHtml(country.symbol).length + 1)}`
}

function usd(amount, country, rates) {
  return escapeHtml(formatUsd(toUsd(amount, country.currency, rates)))
}

function averagedPlaces(places) {
  return places.filter((place) => place.kind === 'city')
}

// One row per food item: the mean of each guide's typical price, and the guides
// at either end.
export function countryFoodPrices(places) {
  const cities = averagedPlaces(places)
  return FOOD_ITEMS.flatMap((food) => {
    const priced = cities.flatMap((place) => {
      const item = compareItem(place, food.id)
      if (!item || (food.match && !food.match(item))) return []
      return [{ place, item, amount: midpoint(item) }]
    })
    if (priced.length === 0) return []
    const byAmount = [...priced].sort((a, b) => a.amount - b.amount || a.place.name.localeCompare(b.place.name, 'en'))
    return [
      {
        ...food,
        average: priced.reduce((sum, row) => sum + row.amount, 0) / priced.length,
        count: priced.length,
        lowest: byAmount[0],
        highest: byAmount.at(-1),
      },
    ]
  })
}

// The country's places in site-rank order, cheapest first, each against the
// country average: the geometric mean of the country's site-rank indexes.
export function countryRanking(country, ranking) {
  const domestic = ranking.filter((row) => row.city.countrySlug === country.slug)
  if (domestic.length === 0) return []
  const average = geometricMean(domestic.map((row) => row.index))
  return domestic
    .map((row) => ({ ...row, relative: row.index / average - 1 }))
    .sort((a, b) => a.relative - b.relative)
}

function relativeText(relative) {
  const percent = Math.round(Math.abs(relative) * 100)
  if (percent < 5) return 'Close to average'
  return `${percent}% ${relative > 0 ? 'above' : 'below'}`
}

function renderAnswer(country, places, rows, rates) {
  const prices = countryFoodPrices(places)
  const row = (id) => prices.find((entry) => entry.id === id)
  const priced = (entry) => `${local(entry.average, country)} (${usd(entry.average, country, rates)})`
  const meals = ['lunch', 'dinner'].map(row).filter(Boolean)
  const drinks = ['coffee', 'beer'].map(row).filter(Boolean)
  if (meals.length === 0 && drinks.length === 0) return ''
  const count = Math.max(...prices.map((entry) => entry.count))
  const sentences = []
  if (meals.length) {
    sentences.push(
      `Averaged across ${count} ${escapeHtml(country.name)} price guides, a meal out costs about ${joinWithAnd(
        meals.map((entry) => `${priced(entry)} for ${entry.words}`),
      )}.`,
    )
  }
  if (drinks.length) {
    // "a coffee is about ¥ 510 (US$3.24) and a local beer about ¥ 810 (US$5.12)"
    const list = joinWithAnd(
      drinks.map((entry, index) => `${entry.words} ${index === 0 ? 'is about' : 'about'} ${priced(entry)}`),
    )
    const lead = meals.length ? '' : `Averaged across ${count} ${escapeHtml(country.name)} price guides, `
    sentences.push(lead ? `${lead}${list}.` : `${list.charAt(0).toUpperCase()}${list.slice(1)}.`)
  }
  const ends =
    rows.length >= 2
      ? `\n        <p class="guide-note">${placeLink(rows[0].city)} is the cheapest place in ${escapeHtml(country.name)} for everyday spending and ${placeLink(rows.at(-1).city)} the most expensive.</p>`
      : ''
  return `      <section class="country-answer" aria-label="Answer">
        <p class="country-answer-text">${sentences.join(' ')}</p>${ends}
      </section>`
}

function figures(amountHtml, usdHtml) {
  return `<div class="guide-figures"><strong>${amountHtml}</strong><span class="range-home">${usdHtml}</span></div>`
}

function rateNote(rateDate) {
  return `Dollars at the mid-market rate of ${escapeHtml(checkedLabel(rateDate))}. Cards, ATMs and exchanges will cost more.`
}

function renderFoodPrices(country, places, rates, rateDate) {
  const prices = countryFoodPrices(places)
  if (prices.length === 0) return ''
  const items = prices
    .map((entry) => {
      const spread =
        entry.count === 1
          ? `Priced in ${placeLink(entry.lowest.place)} only.`
          : roundForDisplay(entry.lowest.amount) === roundForDisplay(entry.highest.amount)
            ? `${local(entry.lowest.amount, country)} in every guide that prices it.`
            : `From ${local(entry.lowest.amount, country)} in ${placeLink(entry.lowest.place)} to ${local(entry.highest.amount, country)} in ${placeLink(entry.highest.place)}.`
      return `          <li>
            <h3 class="guide-item-title"><span class="guide-item-mark" aria-hidden="true">${itemMark({ id: entry.id })}</span><span>${escapeHtml(entry.label)}</span></h3>
            <div class="guide-row"><span>Average of ${entry.count} ${entry.count === 1 ? 'guide' : 'guides'}</span>${figures(local(entry.average, country), usd(entry.average, country, rates))}</div>
            <p>${spread}</p>
          </li>`
    })
    .join('\n')
  return `      <section class="country-prices" aria-labelledby="country-prices-heading">
        <h2 id="country-prices-heading">Food and drink prices in ${escapeHtml(country.name)}</h2>
        <ol class="guide-list">
${items}
        </ol>
        <p class="guide-note">Each guide's typical price, averaged. ${rateNote(rateDate)}</p>
      </section>`
}

// The prices the rank is built from. Not a total: the rank weighs each item
// equally, so a sum dominated by dinner could contradict the order.
function basketLine(city, country) {
  return COMPARE_ITEM_IDS.filter((id) => compareItem(city, id))
    .map((id) => `<span>${BASKET_WORDS[id]} ${local(midpoint(compareItem(city, id)), country)}</span>`)
    .join(' · ')
}

function renderComparison(country, rows) {
  if (rows.length < 2) return ''
  const widest = Math.max(...rows.map((row) => Math.abs(row.relative)))
  const items = rows
    .map((row) => {
      // Half the track each way: the widest gap from average reaches the end.
      const width = widest === 0 ? 0 : Math.round((Math.abs(row.relative) / widest) * 500) / 10
      const side = row.relative < 0 ? 'is-below' : 'is-above'
      const anchor = row.relative < 0 ? 'right' : 'left'
      return `          <li>
            <div class="country-compare-head">${placeLink(row.city)}<span>${relativeText(row.relative)}</span></div>
            <div class="country-compare-bar" aria-hidden="true"><span class="country-compare-fill ${side}" style="${anchor}:50%;width:${width}%"></span></div>
            <p>${basketLine(row.city, country)}</p>
          </li>`
    })
    .join('\n')
  return `      <section class="country-compare" aria-labelledby="country-compare-heading">
        <h2 id="country-compare-heading">Cheapest to most expensive places in ${escapeHtml(country.name)}</h2>
        <p class="guide-note">Everyday spending on coffee, a casual lunch, a local beer and a typical dinner in each guide, against the ${escapeHtml(country.name)} average.</p>
        <ol class="country-compare-list">
${items}
        </ol>
      </section>`
}

function skiRow(place, row, country, rates) {
  const item = compareItem(place, row.id)
  if (!item) return ''
  const span = pricedSpan(item)
  const dollars =
    span.low === span.high
      ? usd(span.low, country, rates)
      : `${usd(span.low, country, rates)} to ${usd(span.high, country, rates)}`
  return `\n            <div class="guide-row"><span>${escapeHtml(row.label)}</span>${figures(localRange(span.low, span.high, country), dollars)}</div>`
}

function renderSkiResorts(country, places, rates, rateDate) {
  const resorts = places
    .filter(isSkiResort)
    .map((place) => ({ place, pass: midpoint(compareItem(place, 'ski-pass')) }))
    .sort((a, b) => a.pass - b.pass || a.place.name.localeCompare(b.place.name, 'en'))
  if (resorts.length === 0) return ''
  const first = resorts[0]
  const last = resorts.at(-1)
  const lede =
    resorts.length === 1
      ? `An adult day lift pass at ${placeLink(first.place)} costs ${local(first.pass, country)} (${usd(first.pass, country, rates)}).`
      : `An adult day lift pass costs from ${local(first.pass, country)} (${usd(first.pass, country, rates)}) at ${placeLink(first.place)} to ${local(last.pass, country)} (${usd(last.pass, country, rates)}) at ${placeLink(last.place)}.`
  const items = resorts
    .map(({ place }) => {
      const context = compareItem(place, 'ski-pass').context
      return `          <li>
            <h3 class="guide-item-title"><span class="guide-item-mark" aria-hidden="true">${itemMark({ id: 'ski-pass' })}</span>${placeLink(place)}</h3>${SKI_ROWS.map((row) => skiRow(place, row, country, rates)).join('')}${context ? `\n            <p>${escapeHtml(context)}</p>` : ''}
          </li>`
    })
    .join('\n')
  return `      <section class="country-ski" aria-labelledby="country-ski-heading">
        <h2 id="country-ski-heading">Ski resorts in ${escapeHtml(country.name)}</h2>
        <p class="guide-note">${lede}</p>
        <ol class="guide-list">
${items}
        </ol>
        <p class="guide-note">Cheapest day pass first. Each resort's guide names the source and check date of every price. ${rateNote(rateDate)}</p>
      </section>`
}

/**
 * The hub's priced sections for one country. `places` are that country's places
 * (each with `countrySlug`), `ranking` is the site rank of every city,
 * `rates` are units of each currency per dollar, and `rateDate` is the day
 * those rates were taken.
 */
export function countryHubSections(country, places, { ranking, rates, rateDate }) {
  const rows = countryRanking(country, ranking)
  return {
    answer: renderAnswer(country, places, rows, rates),
    prices: renderFoodPrices(country, places, rates, rateDate),
    comparison: renderComparison(country, rows),
    skiResorts: renderSkiResorts(country, places, rates, rateDate),
  }
}
