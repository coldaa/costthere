import { publishedPlaces, type CatalogueCountry } from '../../data/catalogue'
import { localToHome } from '../converter/conversion'
import type { HomeCurrency } from '../converter/home-currency'
import type { RateSnapshot } from '../rates/fallback-rates'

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
  const guide = document.querySelector('section.guide')
  if (!guide) return
  for (const slot of guide.querySelectorAll('.range-home')) slot.remove()
}

export function fillPlaceRangeTranslations(
  home: HomeCurrency,
  rates: RateSnapshot,
  country: CatalogueCountry,
  placeSlug: string,
): void {
  const place = publishedPlaces().find((item) => item.slug === placeSlug && item.country === country.slug)
  const guide = document.querySelector('section.guide')
  if (!place || !guide) return

  for (const row of guide.querySelectorAll('.guide-row')) {
    const label = row.querySelector(':scope > span')?.textContent
    const item = place.items.find((entry) => entry.label === label)
    const strong = row.querySelector('strong')
    if (!item || !(strong instanceof HTMLElement)) continue
    const text = homeRangeText(item.low, item.high, country, rates, home)
    const slot = text ? homeSlot(strong) : existingSlot(strong)
    if (!slot) continue
    if (text) slot.textContent = text
    else slot.remove()
  }
}

function formatHome(value: number, home: HomeCurrency): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: home,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function homeSlot(strong: HTMLElement): HTMLElement {
  const figures = figuresFor(strong)
  const existing = figures.querySelector(':scope > .range-home')
  if (existing instanceof HTMLElement) return existing
  const slot = document.createElement('span')
  slot.className = 'range-home'
  figures.append(slot)
  return slot
}

function existingSlot(strong: HTMLElement): HTMLElement | null {
  const parent = strong.parentElement
  if (!parent?.classList.contains('guide-figures')) return null
  const slot = parent.querySelector(':scope > .range-home')
  return slot instanceof HTMLElement ? slot : null
}

function figuresFor(strong: HTMLElement): HTMLElement {
  const parent = strong.parentElement
  if (parent?.classList.contains('guide-figures')) return parent
  const figures = document.createElement('div')
  figures.className = 'guide-figures'
  strong.replaceWith(figures)
  figures.append(strong)
  return figures
}
