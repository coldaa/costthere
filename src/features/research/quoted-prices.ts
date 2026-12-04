import type { DraftedItem } from './outcome'
import type { PriceBand, PriceItem } from '../../data/price-guides/types'

type Quoted = { itemId: string; band?: PriceBand['name']; quotedLine: string }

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
        const text = own
          .filter((quote) => quote.band === band.name)
          .map((quote) => quote.quotedLine)
          .join('\n')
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
