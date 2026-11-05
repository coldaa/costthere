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
}
const ITEM_EMOJI = {
  snack: '🍪',
  tip: '🪙',
  extra: '✨',
  entrance: '🎟️',
  rental: '🎒',
  package: '🥾',
}

function renderAmount(low, high, country) {
  return `          <div class="guide-row" data-low="${low}" data-high="${high}">
            <div class="guide-figures">
              <strong>${escapeHtml(formatRange(low, high, country))}</strong>
              <span class="range-home"></span>
            </div>
          </div>`
}

function itemMark(item) {
  const file = ITEM_ICON[item.id]
  if (file) {
    return `<img src="/${file}" alt="" width="48" height="48">`
  }
  return ITEM_EMOJI[item.id] ?? '•'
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

function renderRangedItem(item, country, options) {
  return `        <li class="guide-range">
${itemTitle(item)}
          <div class="guide-range-card">
${cardHead('Typical range', spendToggle(item, null, options))}
            <div class="guide-band-body">
${renderAmount(item.low, item.high, country)}
              <p>${escapeHtml(item.context)}</p>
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
              <p>${escapeHtml(band.buys)}</p>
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
          </ol>
        </li>`
}

function renderGuideItem(item, country, place, options) {
  return item.bands ? renderBandedItem(item, country, place, options) : renderRangedItem(item, country, options)
}

function renderGuideLists(place, country, options) {
  const groups = place.groups ?? []
  if (groups.length === 0) {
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

export function renderGuideSection(place, country, options = {}) {
  return `      <section class="guide" aria-label="${escapeHtml(place.name)} price guide">
${renderGuideLists(place, country, options)}
        <p class="guide-note">Typical ranges, not a live menu.</p>
      </section>`
}
