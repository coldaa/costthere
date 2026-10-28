import type { PriceItem, PriceSource } from './price-guides/types'

export type CatalogueCountry = {
  slug: string
  name: string
  currency: string
  currencyName: string
  symbol: string
  minorUnits: number
  timezone: string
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
}

export type StoredPlace = PlaceFile & { country: string }

const countryModules = import.meta.glob('../../data/catalogue/countries/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, CountryFile>

const placeModules = import.meta.glob('../../data/catalogue/places/*/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, PlaceFile>

const COUNTRIES: CatalogueCountry[] = Object.values(countryModules)
  .map((country) => ({
    slug: country.slug,
    name: country.name,
    currency: country.currency,
    currencyName: country.currencyName,
    symbol: country.symbol,
    minorUnits: country.minorUnits,
    timezone: country.timezone,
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

export function publishedPlaces(): StoredPlace[] {
  return PLACES
}
