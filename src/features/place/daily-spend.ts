import type { PriceBand, PriceItem } from '../../data/price-guides/types'

export const DAILY_SPEND_STORAGE_KEY = 'trip-money.daily-spend.v1'
export const MAX_QUANTITY = 9

export type BandName = PriceBand['name']

export type SpendLine = {
  item: string
  band: BandName | null
  quantity: number
}

export type PricedLine = SpendLine & {
  label: string
  low: number
  high: number
}

export type DaySpend = {
  lines: PricedLine[]
  low: number
  high: number
}

type SpendStorage = Pick<Storage, 'getItem' | 'setItem'>

const BANDS: readonly BandName[] = ['budget', 'mid-range', 'luxury']

export function sameLine(line: Pick<SpendLine, 'item' | 'band'>, item: string, band: BandName | null): boolean {
  return line.item === item && line.band === band
}

export function hasLine(lines: readonly SpendLine[], item: string, band: BandName | null): boolean {
  return lines.some((line) => sameLine(line, item, band))
}

export function toggleLine(lines: readonly SpendLine[], item: string, band: BandName | null): SpendLine[] {
  if (hasLine(lines, item, band)) return lines.filter((line) => !sameLine(line, item, band))
  return [...lines, { item, band, quantity: 1 }]
}

export function setQuantity(
  lines: readonly SpendLine[],
  item: string,
  band: BandName | null,
  quantity: number,
): SpendLine[] {
  if (quantity <= 0) return lines.filter((line) => !sameLine(line, item, band))
  const capped = Math.min(Math.round(quantity), MAX_QUANTITY)
  return lines.map((line) => (sameLine(line, item, band) ? { ...line, quantity: capped } : line))
}

export function priceDay(lines: readonly SpendLine[], items: readonly PriceItem[]): DaySpend {
  const priced: PricedLine[] = []
  for (const line of lines) {
    const item = items.find((entry) => entry.id === line.item)
    if (!item) continue
    const span = 'bands' in item ? item.bands.find((band) => band.name === line.band) : line.band ? null : item
    if (!span) continue
    priced.push({ ...line, label: item.label, low: span.low * line.quantity, high: span.high * line.quantity })
  }
  return {
    lines: priced,
    low: priced.reduce((sum, line) => sum + line.low, 0),
    high: priced.reduce((sum, line) => sum + line.high, 0),
  }
}

export function readDailySpend(place: string, storage: Pick<Storage, 'getItem'> = localStorage): SpendLine[] {
  const all = readAll(storage)
  const lines = all[place]
  return Array.isArray(lines) ? lines.filter(isLine) : []
}

export function writeDailySpend(place: string, lines: readonly SpendLine[], storage: SpendStorage = localStorage): void {
  const all = readAll(storage)
  if (lines.length === 0) delete all[place]
  else all[place] = lines.map(({ item, band, quantity }) => ({ item, band, quantity }))
  storage.setItem(DAILY_SPEND_STORAGE_KEY, JSON.stringify(all))
}

function readAll(storage: Pick<Storage, 'getItem'>): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(DAILY_SPEND_STORAGE_KEY) ?? '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function isLine(value: unknown): value is SpendLine {
  if (!value || typeof value !== 'object') return false
  const line = value as Record<string, unknown>
  return (
    typeof line.item === 'string' &&
    (line.band === null || BANDS.includes(line.band as BandName)) &&
    Number.isInteger(line.quantity) &&
    (line.quantity as number) > 0 &&
    (line.quantity as number) <= MAX_QUANTITY
  )
}

export function syncSpendToggles(root: ParentNode, lines: readonly SpendLine[]): void {
  for (const button of root.querySelectorAll<HTMLButtonElement>('button.spend-toggle')) {
    const { item, band } = toggleTarget(button)
    button.setAttribute('aria-pressed', hasLine(lines, item, band) ? 'true' : 'false')
  }
}

export function toggleTarget(button: HTMLElement): { item: string; band: BandName | null } {
  const band = button.dataset.spendBand
  return {
    item: button.dataset.spendItem ?? '',
    band: band && BANDS.includes(band as BandName) ? (band as BandName) : null,
  }
}
