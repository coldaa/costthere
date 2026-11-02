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

function renderRangedItem(item, country) {
  return `        <li class="guide-range">
${itemTitle(item)}
          <div class="guide-range-card">
${renderAmount(item.low, item.high, country)}
            <p>${escapeHtml(item.context)}</p>
          </div>
        </li>`
}

function renderBandCard(band, country) {
  const tone = band.name === 'mid-range' ? 'mid' : band.name
  return `          <li class="guide-band guide-band-${tone}">
            <div class="guide-band-layout">
              <span class="guide-band-name">${escapeHtml(BAND_LABEL[band.name])}</span>
${renderAmount(band.low, band.high, country)}
              <p>${escapeHtml(band.buys)}</p>
            </div>
          </li>`
}

function renderMissingBand(name, place) {
  const sentence = `No ${name} band for this item in ${place.name}`
  if (name !== 'luxury') {
    return `          <li class="guide-band guide-band-missing">
            <p>${escapeHtml(sentence)}</p>
          </li>`
  }
  return `          <li class="guide-band guide-band-luxury guide-band-missing">
            <span class="guide-band-name">Luxury</span>
            <p>${escapeHtml(sentence)}</p>
          </li>`
}

function renderBandedItem(item, country, place) {
  const byName = new Map(item.bands.map((band) => [band.name, band]))
  const tracks = BAND_ORDER.map((name) => {
    const band = byName.get(name)
    return band ? renderBandCard(band, country) : renderMissingBand(name, place)
  }).join('\n')
  return `        <li>
${itemTitle(item)}
          <ol class="guide-bands">
${tracks}
          </ol>
        </li>`
}

function renderGuideItem(item, country, place) {
  return item.bands ? renderBandedItem(item, country, place) : renderRangedItem(item, country)
}

function renderGuideLists(place, country) {
  const groups = place.groups ?? []
  if (groups.length === 0) {
    return `        <ol class="guide-list">
${place.items.map((item) => renderGuideItem(item, country, place)).join('\n')}
        </ol>`
  }

  const byId = new Map(place.items.map((item) => [item.id, item]))
  return groups
    .map((group) => {
      const items = group.items.map((id) => byId.get(id))
      return `        <h2>${escapeHtml(group.heading)}</h2>
        <ol class="guide-list">
${items.map((item) => renderGuideItem(item, country, place)).join('\n')}
        </ol>`
    })
    .join('\n')
}

export function renderGuideSection(place, country) {
  return `      <section class="guide" aria-label="${escapeHtml(place.name)} price guide">
${renderGuideLists(place, country)}
        <p class="guide-note">Typical ranges, not a live menu.</p>
      </section>`
}
