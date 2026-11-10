import type { CatalogueCountry } from '../../data/catalogue'
import { formatHome, localToHome, usdToHome } from '../converter/conversion'
import type { HomeCurrency } from '../converter/home-currency'
import type { RateSnapshot } from '../rates/fallback-rates'
import { formatUsdRange } from '../../../scripts/guide-html.mjs'

export function homeRangeText(
  low: number,
  high: number,
  country: CatalogueCountry,
  rates: RateSnapshot,
  home: HomeCurrency,
): string | null {
  try {
    const lowText = formatHome(localToHome(low, country, rates, home), home)
    if (low === high) return lowText
    const highText = formatHome(localToHome(high, country, rates, home), home)
    return `${lowText} to ${highText}`
  } catch {
    return null
  }
}

export function clearPlaceRangeTranslations(): void {
  fillOfferPrices(null, 'USD')
  const guide = document.querySelector('section.guide')
  if (!guide) return
  for (const slot of guide.querySelectorAll('.range-home')) slot.remove()
}

// An offer is priced in home currency alone: around the partner's dollar price,
// or exactly that price for a dollar traveller or when there is no rate.
export function offerPriceText(low: number, high: number, rates: RateSnapshot | null, home: HomeCurrency): string {
  if (!rates || home === 'USD') return formatUsdRange(low, high)
  return `Around ${formatHome(usdToHome(low, rates, home), home)} to ${formatHome(usdToHome(high, rates, home), home)}`
}

function fillOfferPrices(rates: RateSnapshot | null, home: HomeCurrency): void {
  for (const row of document.querySelectorAll('.offer-row')) {
    if (!(row instanceof HTMLElement)) continue
    const low = Number(row.dataset.usdLow)
    const high = Number(row.dataset.usdHigh)
    const strong = row.querySelector('strong')
    if (!Number.isFinite(low) || !Number.isFinite(high) || !strong) continue
    strong.textContent = offerPriceText(low, high, rates, home)
  }
}

export function fillPlaceRangeTranslations(
  home: HomeCurrency,
  rates: RateSnapshot,
  country: CatalogueCountry,
): void {
  const guide = document.querySelector('section.guide')
  fillOfferPrices(rates, home)
  if (!guide) return

  for (const row of guide.querySelectorAll('.guide-row')) {
    if (!(row instanceof HTMLElement)) continue
    const low = Number(row.dataset.low)
    const high = Number(row.dataset.high)
    const strong = row.querySelector('strong')
    if (!Number.isFinite(low) || !Number.isFinite(high) || !(strong instanceof HTMLElement)) continue
    const text = homeRangeText(low, high, country, rates, home)
    const slot = text ? homeSlot(strong) : existingHomeRange(strong)
    if (!slot) continue
    if (text) slot.textContent = text
    else slot.remove()
  }
}

function homeSlot(strong: HTMLElement): HTMLElement {
  const figures = localAmountFigures(strong)
  const existing = figures.querySelector(':scope > .range-home')
  if (existing instanceof HTMLElement) return existing
  const slot = document.createElement('span')
  slot.className = 'range-home'
  figures.append(slot)
  return slot
}

function existingHomeRange(strong: HTMLElement): HTMLElement | null {
  const parent = strong.parentElement
  if (!parent?.classList.contains('guide-figures')) return null
  const slot = parent.querySelector(':scope > .range-home')
  return slot instanceof HTMLElement ? slot : null
}

function localAmountFigures(strong: HTMLElement): HTMLElement {
  const parent = strong.parentElement
  if (parent?.classList.contains('guide-figures')) return parent
  const figures = document.createElement('div')
  figures.className = 'guide-figures'
  strong.replaceWith(figures)
  figures.append(strong)
  return figures
}
