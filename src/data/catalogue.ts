import type { PriceItem, PriceSource } from './price-guides/types'
import { applyOfferLinks, type OfferLinks } from '../../scripts/offer-links.mjs'

export type CatalogueCountry = {
  slug: string
  name: string
  currency: string
  currencyName: string
  symbol: string
  minorUnits: number
  timezone: string
  offer?: CountryOffer
}

// A partner product for the country, priced by the partner in USD. Not an item.
export type CountryOffer = {
  partner: string
  product: string
  low: { plan: string; usd: number }
  high: { plan: string; usd: number }
  countryLink?: string
  tripLink?: string
}

export type PublishedPlace = {
  id: string
  name: string
  kind: 'city' | 'trek'
  country: string
}

type CountryFile = CatalogueCountry

type PlaceFile = {
  slug: string
  name: string
  kind: 'city' | 'trek'
  reviewDate: string
  items: PriceItem[]
  sources: PriceSource[]
  answer?: string
  brief?: string
  groups?: { heading: string; items: string[] }[]
}

export type StoredPlace = PlaceFile & { country: string }

// Vite replaces these calls while bundling. Playwright loads the same module in
// Node, where import.meta.glob is absent, so the catch reads the JSON files.
const countryModules = loadCatalogueModules<CountryFile>(
  () =>
    import.meta.glob('../../data/catalogue/countries/*.json', {
      eager: true,
      import: 'default',
    }) as Record<string, CountryFile>,
  'countries',
)

const placeModules = loadCatalogueModules<PlaceFile>(
  () =>
    import.meta.glob('../../data/catalogue/places/*/*.json', {
      eager: true,
      import: 'default',
    }) as Record<string, PlaceFile>,
  'places',
)

// eSIM offer links fetched before the build; absent when there is no token.
const generatedLinkModules = loadCatalogueModules<OfferLinks>(
  () =>
    import.meta.glob('../../data/catalogue/links/*.json', {
      eager: true,
      import: 'default',
    }) as Record<string, OfferLinks>,
  'links',
)

type DirentLike = { name: string; isDirectory: () => boolean }

type NodeFs = {
  readdirSync: (dir: string, options: { withFileTypes: true }) => DirentLike[]
  readFileSync: (file: string, encoding: 'utf8') => string
}

type NodePath = {
  join: (...parts: string[]) => string
  sep: string
}

function loadCatalogueModules<T>(bundled: () => Record<string, T>, dir: string): Record<string, T> {
  try {
    return bundled()
  } catch (error) {
    // Vite inlines the glob and sets PROD, so this branch is absent from the client bundle.
    // Playwright loads the module in Node, where the glob call throws.
    if (import.meta.env?.PROD) throw error
    return readCatalogueDir<T>(dir)
  }
}

function readCatalogueDir<T>(dir: string): Record<string, T> {
  const proc = (globalThis as { process?: { cwd?: () => string; getBuiltinModule?: (id: string) => unknown } })
    .process
  const fs = proc?.getBuiltinModule?.('node:fs') as NodeFs | undefined
  const path = proc?.getBuiltinModule?.('node:path') as NodePath | undefined
  const root = proc?.cwd?.()
  if (!fs || !path || !root) throw new Error('Catalogue JSON is not available in this runtime')

  const found: Record<string, T> = {}
  const walk = (current: string) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) {
        walk(full)
        continue
      }
      if (!entry.name.endsWith('.json')) continue
      found[full.split(path.sep).join('/')] = JSON.parse(fs.readFileSync(full, 'utf8')) as T
    }
  }
  const start = path.join(root, 'data/catalogue', dir)
  try {
    walk(start)
  } catch (error) {
    // Generated links are optional; the countries and places folders are not.
    if (dir === 'links') return found
    throw error
  }
  return found
}

const linkedCountries = applyOfferLinks(
  { countries: Object.values(countryModules), places: [] },
  Object.values(generatedLinkModules)[0],
).countries

const COUNTRIES: CatalogueCountry[] = linkedCountries
  .map((country) => ({
    slug: country.slug,
    name: country.name,
    currency: country.currency,
    currencyName: country.currencyName,
    symbol: country.symbol,
    minorUnits: country.minorUnits,
    timezone: country.timezone,
    ...(country.offer ? { offer: country.offer } : {}),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'))

const COUNTRY_SLUGS = new Set(COUNTRIES.map((country) => country.slug))

const PLACES: StoredPlace[] = []

for (const [modulePath, place] of Object.entries(placeModules)) {
  const country = modulePath.split('/').at(-2)
  if (!country || !COUNTRY_SLUGS.has(country)) {
    throw new Error(`Unknown country in ${modulePath}`)
  }
  if (PLACES.some((existing) => existing.slug === place.slug)) {
    throw new Error(`Duplicate place slug ${place.slug}`)
  }
  PLACES.push({ ...place, country })
}

export function countries(): CatalogueCountry[] {
  return COUNTRIES
}

export function country(slug: string): CatalogueCountry | null {
  return COUNTRIES.find((item) => item.slug === slug) ?? null
}

export function placesForCountry(country: string): PublishedPlace[] {
  return PLACES.filter((place) => place.country === country)
    .map((place) => ({
      id: place.slug,
      name: place.name,
      kind: place.kind,
      country: place.country,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

// Slugs are unique across the whole catalogue, so a slug alone finds its place.
export function placeBySlug(slug: string): PublishedPlace | null {
  const found = PLACES.find((place) => place.slug === slug)
  return found ? { id: found.slug, name: found.name, kind: found.kind, country: found.country } : null
}

export function publishedPlaces(): StoredPlace[] {
  return PLACES
}
