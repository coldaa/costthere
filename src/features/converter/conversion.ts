export type LocalCurrency = 'COP' | 'PEN'

export function gbpToLocal(gbp: number, rate: number, currency: LocalCurrency): number {
  const raw = gbp * rate
  return currency === 'COP' ? Math.round(raw) : roundTo(raw, 2)
}

export function localToGbp(local: number, rate: number): number {
  if (rate === 0) return 0
  return roundTo(local / rate, 2)
}

export function parseAmount(input: string): number | null {
  const normalised = input.replace(/,/g, '').replace(/\s/g, '').trim()
  if (!normalised) return null
  const value = Number(normalised)
  return Number.isFinite(value) ? value : null
}

export function formatGbp(value: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatLocal(value: number, currency: LocalCurrency): string {
  if (currency === 'COP') {
    return `COP ${new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }).format(value)}`
  }

  return `S/ ${new Intl.NumberFormat('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}`
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}
