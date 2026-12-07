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

const BAND_ORDER = ['budget', 'mid-range', 'luxury']
const BAND_LABEL = { budget: 'Budget', 'mid-range': 'Mid-range', luxury: 'Luxury' }
const ITEM_ICON = {
  coffee: 'coffee.png',
  lunch: 'lunch.png',
  meal: 'lunch.png',
  beer: 'beer.png',
  water: 'water.png',
  springs: 'water.png',
  dinner: 'dinner.png',
  taxi: 'taxi.png',
  transit: 'bus.png',
  'airport-bus': 'bus.png',
}
const ITEM_EMOJI = {
  snack: '🍪',
  tip: '🪙',
  extra: '✨',
  entrance: '🎟️',
  rental: '🎒',
  package: '🥾',
  'ski-pass': '🎿',
  'ski-pass-online': '🎿',
  'ski-pass-child': '🎿',
  'ski-rental': '⛷️',
}

function renderAmount(low, high, country) {
  return `          <div class="guide-row" data-low="${low}" data-high="${high}">
            <div class="guide-figures">
              <strong>${escapeHtml(formatRange(low, high, country))}</strong>
              <span class="range-home"></span>
            </div>
          </div>`
}

// Items added by a deepening run are named by kind: entrance-*, transfer-*, restaurant-*.
const PREFIX_ICON = [
  ['transfer-', 'bus.png'],
  ['airport-', 'bus.png'],
]
const PREFIX_EMOJI = [
  ['entrance-', '🎟️'],
  ['tour-', '🧭'],
  ['restaurant-', '🍽️'],
  ['ride-', '🚡'],
]

export function itemMark(item) {
  const file = ITEM_ICON[item.id] ?? PREFIX_ICON.find(([prefix]) => item.id.startsWith(prefix))?.[1]
  if (file) {
    return `<img src="/${file}" alt="" width="62" height="62">`
  }
  return ITEM_EMOJI[item.id] ?? PREFIX_EMOJI.find(([prefix]) => item.id.startsWith(prefix))?.[1] ?? '•'
}

function itemTitle(item) {
  return `          <h3 class="guide-item-title"><span class="guide-item-mark" aria-hidden="true">${itemMark(item)}</span><span>${escapeHtml(item.label)}</span></h3>`
}

function spendToggle(item, band, options) {
  if (!options.spend) return ''
  const what = band ? `${item.label}, ${BAND_LABEL[band]}` : item.label
  return `
              <button type="button" class="spend-toggle" aria-pressed="false" data-spend-item="${escapeHtml(item.id)}"${band ? ` data-spend-band="${band}"` : ''}>
                <span class="sr-only">Add to daily spend: ${escapeHtml(what)}</span>
                <span class="spend-toggle-add" aria-hidden="true">Add<span class="spend-toggle-long"> to daily spend</span></span>
                <span class="spend-toggle-added" aria-hidden="true">Added</span>
              </button>`
}

function cardHead(label, toggle) {
  return `            <div class="guide-band-head">
              <span class="guide-band-name">${escapeHtml(label)}</span>${toggle}
            </div>`
}

const CHECK_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export function checkedLabel(isoDate) {
  return CHECK_DATE.format(new Date(`${isoDate}T00:00:00Z`))
}

// Where this one price came from and when it was last re-fetched. A price a
// person merged over a checker flag says so, rather than claiming "verified".
// A band quoted from its own page carries its own line (ADR 0012).
export function sourceLine(item, indent = '              ', country = null) {
  if (item.points?.length && country) return pointsLine(item.points, indent, country)
  if (!item.source || !item.checked) return ''
  const verb = item.check === 'hand-checked' ? 'Checked by hand against' : 'Verified against'
  return `\n${indent}<p class="guide-source">${verb} <a href="${escapeHtml(item.source.url)}" rel="nofollow noopener" target="_blank">${escapeHtml(item.source.title)}</a>, <time datetime="${escapeHtml(item.checked)}">${escapeHtml(checkedLabel(item.checked))}</time></p>`
}

// A band set from several restaurants names each one with its own price, and
// the date of the newest re-fetch (ADR 0013).
function pointsLine(points, indent, country) {
  const verb = points.some((point) => point.check === 'hand-checked') ? 'Checked by hand against' : 'Verified against'
  const named = points.map(
    (point) =>
      `<a href="${escapeHtml(point.source.url)}" rel="nofollow noopener" target="_blank">${escapeHtml(point.source.title)}</a> (${escapeHtml(formatRange(point.low, point.high, country))})`,
  )
  const list = named.length > 1 ? `${named.slice(0, -1).join(', ')} and ${named.at(-1)}` : named[0]
  const latest = points.map((point) => point.checked).sort().at(-1)
  return `\n${indent}<p class="guide-source">${verb} ${list}, <time datetime="${escapeHtml(latest)}">${escapeHtml(checkedLabel(latest))}</time></p>`
}

function renderRangedItem(item, country, options) {
  return `        <li class="guide-range">
${itemTitle(item)}
          <div class="guide-range-card">
${cardHead('Typical range', spendToggle(item, null, options))}
            <div class="guide-band-body">
${renderAmount(item.low, item.high, country)}
              <p>${escapeHtml(item.context)}</p>${sourceLine(item)}
            </div>
          </div>
        </li>`
}

function renderBandCard(item, band, country, options) {
  const tone = band.name === 'mid-range' ? 'mid' : band.name
  return `          <li class="guide-band guide-band-${tone}">
${cardHead(BAND_LABEL[band.name], spendToggle(item, band.name, options))}
            <div class="guide-band-body">
${renderAmount(band.low, band.high, country)}
              <p>${escapeHtml(band.buys)}</p>${sourceLine(band, undefined, country)}
            </div>
          </li>`
}

function renderMissingBand(name, place) {
  const sentence = `No ${name} band for this item in ${place.name}`
  return `          <li class="guide-band guide-band-missing">
${cardHead(BAND_LABEL[name], '')}
            <div class="guide-band-body">
              <p>${escapeHtml(sentence)}</p>
            </div>
          </li>`
}

function renderBandedItem(item, country, place, options) {
  const byName = new Map(item.bands.map((band) => [band.name, band]))
  const tracks = BAND_ORDER.map((name) => {
    const band = byName.get(name)
    return band ? renderBandCard(item, band, country, options) : renderMissingBand(name, place)
  }).join('\n')
  return `        <li>
${itemTitle(item)}
          <ol class="guide-bands">
${tracks}
          </ol>${sourceLine(item, '          ')}
        </li>`
}

function renderGuideItem(item, country, place, options) {
  return item.bands ? renderBandedItem(item, country, place, options) : renderRangedItem(item, country, options)
}

// A group of tours or activities sits below the eSIM offer, after the everyday prices.
const isTourGroup = (group) => group.items.every((id) => id.startsWith('tour-'))

function renderGuideLists(place, country, options, which = (group) => !isTourGroup(group)) {
  const groups = (place.groups ?? []).filter(which)
  if (groups.length === 0) {
    if (place.groups?.length) return ''
    return `        <ol class="guide-list">
${place.items.map((item) => renderGuideItem(item, country, place, options)).join('\n')}
        </ol>`
  }

  const byId = new Map(place.items.map((item) => [item.id, item]))
  return groups
    .map((group) => {
      const items = group.items.map((id) => byId.get(id))
      return `        <h2>${escapeHtml(group.heading)}</h2>
        <ol class="guide-list">
${items.map((item) => renderGuideItem(item, country, place, options)).join('\n')}
        </ol>`
    })
    .join('\n')
}

const USD = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatUsdRange(low, high) {
  return `${USD.format(low)} to ${USD.format(high)}`
}

// An offer is a partner product, not an item: it has no spend toggle, and its
// price is the partner's USD price, translated to home currency on the client.
function offerSentence(offer) {
  return `The lower price is for ${offer.low.plan}, the upper for ${offer.high.plan}. Buy it before you travel: the plan only starts when you connect in ${offer.countryName}.`
}

export function renderOfferCard(offer, priceText = formatUsdRange(offer.low.usd, offer.high.usd)) {
  const what = `${offer.product} for ${offer.countryName}`
  return `        <li class="guide-offer">
          <a class="guide-offer-link" href="${escapeHtml(offer.link)}" target="_blank" rel="sponsored noopener">
            <h3 class="guide-item-title"><span class="guide-item-mark" aria-hidden="true">📶</span><span>${escapeHtml(what)}</span></h3>
            <div class="guide-range-card guide-offer-card">
              <div class="guide-band-head">
                <span class="guide-band-name">Partner link</span>
                <span class="offer-cta">Compare plans<span class="sr-only"> on ${escapeHtml(offer.partner)}</span></span>
              </div>
              <div class="guide-band-body">
                <div class="offer-row" data-usd-low="${offer.low.usd}" data-usd-high="${offer.high.usd}">
                  <div class="guide-figures">
                    <strong>${escapeHtml(priceText)}</strong>
                  </div>
                </div>
                <p>${escapeHtml(offerSentence(offer))}</p>
              </div>
            </div>
          </a>
        </li>`
}

function renderOfferList(options) {
  if (!options.offer) return ''
  return `
        <ol class="guide-list guide-offers">
${renderOfferCard(options.offer)}
        </ol>`
}

export function renderGuideSection(place, country, options = {}) {
  return `      <section class="guide" aria-label="${escapeHtml(place.name)} price guide">
${renderGuideLists(place, country, options)}${renderOfferList(options)}
${place.groups?.length ? renderGuideLists(place, country, options, isTourGroup) : ''}
        <p class="guide-note">Typical ranges, not a live menu.</p>
      </section>`
}
