export const DEFAULT_SITE_URL: string
export const repoRoot: string

type Catalogue = {
  countries: Array<{ slug: string; symbol: string; minorUnits: number }>
  places: Array<{
    slug: string
    countrySlug: string
    name: string
    items: Array<{ id: string; label: string; low: number; high: number }>
  }>
}

export function loadCatalogue(root: string): Catalogue

export function renderHomePage(options: {
  catalogue: Catalogue
  stylesheetHref: string
  siteUrl: string
}): string
