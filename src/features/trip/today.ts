import type { CatalogueCountry } from '../../data/catalogue'

export function todayInCountryTz(country: CatalogueCountry, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: country.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}
