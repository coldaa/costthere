export function renderGuideSection(
  place: {
    name: string
    items: readonly unknown[]
    groups?: readonly { heading: string; items: readonly string[] }[]
  },
  country: { symbol: string; minorUnits: number },
  options?: { spend?: boolean },
): string

export function formatUsdRange(low: number, high: number): string

export function renderOfferCard(
  offer: {
    partner: string
    product: string
    countryName: string
    link: string
    low: { plan: string; usd: number }
    high: { plan: string; usd: number }
  },
  priceText?: string,
): string
