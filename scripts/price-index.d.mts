export type RankedCity = {
  city: { slug: string; name: string; countrySlug: string }
  ids: string[]
  index: number
  rank: number
}

export function siteExpenseIndex(
  catalogue: {
    countries: readonly { slug: string; currency: string }[]
    places: readonly { slug: string; name: string; kind: string; countrySlug: string; items: readonly unknown[] }[]
  },
  rates: Record<string, number>,
): RankedCity[]
