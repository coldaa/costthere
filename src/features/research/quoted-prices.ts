import type { DraftedItem } from './outcome'
import type { PriceBand, PriceItem } from '../../data/price-guides/types'

type Quoted = { itemId: string; band?: PriceBand['name']; low?: number; high?: number; quotedLine: string }

function amounts(item: { low?: number; high?: number; bands?: { low: number; high: number }[] }): number[] {
  if (item.bands && item.bands.length > 0) return item.bands.flatMap((band) => [band.low, band.high])
  if (typeof item.low === 'number' && typeof item.high === 'number') return [item.low, item.high]
  return []
}

function sameAmounts(
  draft: { low?: number; high?: number; bands?: { low: number; high: number }[] },
  written: { low?: number; high?: number; bands?: { low: number; high: number }[] },
): boolean {
  const left = amounts(draft)
  const right = amounts(written)
  return left.length === right.length && left.every((amount, index) => amount === right[index])
}

export function amountAppears(amount: number, text: string): boolean {
  const digits = String(Math.trunc(Math.abs(amount)))
  const body = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '[.,]?')
  return new RegExp(`(?<!\\d)${body}(?!\\d)`).test(text)
}

export function amountsMissingFromQuotedLines(
  draftItems: DraftedItem[],
  writtenItems: PriceItem[],
  quotes: Quoted[],
): { itemId: string; amount: number }[] {
  const missing: { itemId: string; amount: number }[] = []
  for (const draft of draftItems) {
    const written = writtenItems.find((item) => item.id === draft.id)
    if (!written || !sameAmounts(draft, written)) continue
    const own = quotes.filter((quote) => quote.itemId === draft.id)
    // A band quoted from its own page must find its amounts on that page alone.
    if ('bands' in written && own.some((quote) => quote.band)) {
      for (const band of written.bands) {
        const points = own.filter((quote) => quote.band === band.name)
        if (points.length > 1) {
          missing.push(...pointAmountsMissing(band, points).map((amount) => ({ itemId: draft.id, amount })))
          continue
        }
        const text = points.map((quote) => quote.quotedLine).join('\n')
        for (const amount of [band.low, band.high]) {
          if (!amountAppears(amount, text)) missing.push({ itemId: draft.id, amount })
        }
      }
      continue
    }
    const text = own.map((quote) => quote.quotedLine).join('\n')
    for (const amount of amounts(written)) {
      if (!amountAppears(amount, text)) missing.push({ itemId: draft.id, amount })
    }
  }
  return missing
}

// A band set from several restaurants (ADR 0013): each point's own price must
// appear in its own line, and the band must run from the lowest point to the
// highest. A point without its own price leaves the band unproven.
function pointAmountsMissing(band: { low: number; high: number }, points: Quoted[]): number[] {
  if (points.some((point) => typeof point.low !== 'number' || typeof point.high !== 'number')) {
    return [band.low, band.high]
  }
  const missing: number[] = []
  for (const point of points) {
    for (const amount of [point.low!, point.high!]) {
      if (!amountAppears(amount, point.quotedLine) && !missing.includes(amount)) missing.push(amount)
    }
  }
  const low = Math.min(...points.map((point) => point.low!))
  const high = Math.max(...points.map((point) => point.high!))
  if (band.low !== low && !missing.includes(band.low)) missing.push(band.low)
  if (band.high !== high && !missing.includes(band.high)) missing.push(band.high)
  return missing
}
