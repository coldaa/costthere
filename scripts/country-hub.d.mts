import type { RankedCity } from './price-index.mjs'

export function formatUsd(value: number): string

export function countryHubSections(
  country: { slug: string; name: string; currency: string; symbol: string; minorUnits: number },
  places: readonly { slug: string; name: string; kind: string; countrySlug: string; items: readonly unknown[] }[],
  options: { ranking: readonly RankedCity[]; rates: Record<string, number>; rateDate: string },
): { answer: string; prices: string; comparison: string; skiResorts: string }
