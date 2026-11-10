import type { CatalogueCountry } from '../../data/catalogue'
import type { RateSnapshot } from '../rates/fallback-rates'
import type { HomeCurrency } from './home-currency'

function quotePerUsd(rates: RateSnapshot, code: string): number {
  if (code === 'USD') return 1
  const value = rates[code.toLowerCase() as keyof RateSnapshot]
  if (typeof value !== 'number') throw new Error(`No USD quote for ${code}`)
  return value
}

export function homeToLocal(
  amount: number,
  home: HomeCurrency,
  rates: RateSnapshot,
  country: CatalogueCountry,
): number {
  const homePerUsd = quotePerUsd(rates, home)
  if (homePerUsd === 0) return 0
  const raw = (amount * quotePerUsd(rates, country.currency)) / homePerUsd
  return roundTo(raw, country.minorUnits)
}

export function localToHome(
  amount: number,
  country: CatalogueCountry,
  rates: RateSnapshot,
  home: HomeCurrency,
): number {
  const localPerUsd = quotePerUsd(rates, country.currency)
  if (localPerUsd === 0) return 0
  return roundTo((amount * quotePerUsd(rates, home)) / localPerUsd, 2)
}

export function usdToHome(amount: number, rates: RateSnapshot, home: HomeCurrency): number {
  return roundTo(amount * quotePerUsd(rates, home), 2)
}

export function parseAmount(input: string): number | null {
  const normalised = input.replace(/,/g, '').replace(/\s/g, '').trim()
  if (!normalised) return null
  const value = Number(normalised)
  return Number.isFinite(value) ? value : null
}

export function formatHome(value: number, home: HomeCurrency): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: home,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatGbp(value: number): string {
  return formatHome(value, 'GBP')
}

export function formatLocal(value: number, country: CatalogueCountry): string {
  const formatted = new Intl.NumberFormat('en-GB', {
    minimumFractionDigits: country.minorUnits,
    maximumFractionDigits: country.minorUnits,
  }).format(value)
  return `${country.symbol} ${formatted}`
}

export function formatRange(low: number, high: number, country: CatalogueCountry): string {
  if (low === high) return formatLocal(low, country)
  const highText = formatLocal(high, country)
  const prefix = `${country.symbol} `
  const highAmount = highText.startsWith(prefix) ? highText.slice(prefix.length) : highText
  return `${formatLocal(low, country)} to ${highAmount}`
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}
