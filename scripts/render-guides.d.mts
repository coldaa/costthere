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

export function loadCatalogue(root: string, options?: { generatedLinks?: boolean }): Catalogue

export function renderHomePage(options: {
  catalogue: Catalogue
  stylesheetHref: string
  siteUrl: string
  tripScriptHref?: string
}): string

export function renderPlacePage(options: {
  place: Catalogue['places'][number]
  country: Catalogue['countries'][number]
  siblings: Catalogue['places']
  siteUrl: string
  stylesheetHref: string
  converterTags: string
}): string

export function renderNotFound(options: { stylesheetHref: string }): string

export const PRIVACY_PATH: string
export const PRIVACY_UPDATED: string
export const KLOOK_PRIVACY_URL: string

export function renderPrivacyPage(options: {
  catalogue: Catalogue
  stylesheetHref: string
  siteUrl: string
  menuScriptHref?: string
}): string
