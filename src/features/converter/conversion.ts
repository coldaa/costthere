import type { RateSnapshot } from '../rates/fallback-rates'
import type { HomeCurrency } from './home-currency'

export type LocalCurrency = 'COP' | 'PEN'

const QUOTE_KEY = {
  COP: 'cop',
  PEN: 'pen',
  GBP: 'gbp',
  EUR: 'eur',
  CAD: 'cad',
  AUD: 'aud',
} as const

function quotePerUsd(rates: RateSnapshot, currency: HomeCurrency | LocalCurrency): number {
  if (currency === 'USD') return 1
  return rates[QUOTE_KEY[currency]]
}

export function homeToLocal(
  amount: number,
  home: HomeCurrency,
  rates: RateSnapshot,
  local: LocalCurrency,
): number {
  const homePerUsd = quotePerUsd(rates, home)
  if (homePerUsd === 0) return 0
  const raw = (amount * quotePerUsd(rates, local)) / homePerUsd
  return local === 'COP' ? Math.round(raw) : roundTo(raw, 2)
}

export function localToHome(
  amount: number,
  local: LocalCurrency,
  rates: RateSnapshot,
  home: HomeCurrency,
): number {
  const localPerUsd = quotePerUsd(rates, local)
  if (localPerUsd === 0) return 0
  return roundTo((amount * quotePerUsd(rates, home)) / localPerUsd, 2)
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
