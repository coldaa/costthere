export const HOME_CURRENCIES = ['USD', 'GBP', 'EUR', 'CAD', 'AUD'] as const

export type HomeCurrency = (typeof HOME_CURRENCIES)[number]

export const HOME_CURRENCY_LABELS: Record<HomeCurrency, string> = {
  USD: 'US dollars (USD)',
  GBP: 'Pound sterling (GBP)',
  EUR: 'Euros (EUR)',
  CAD: 'Canadian dollars (CAD)',
  AUD: 'Australian dollars (AUD)',
}

const HOME_CURRENCY_NAMES: Record<HomeCurrency, string> = {
  USD: 'dollars',
  GBP: 'pounds',
  EUR: 'euros',
  CAD: 'Canadian dollars',
  AUD: 'Australian dollars',
}

export function homeCurrencyName(currency: HomeCurrency): string {
  return HOME_CURRENCY_NAMES[currency]
}

export const HOME_CURRENCY_KEY = 'trip-money-home-currency'

const EURO_REGIONS = new Set([
  'AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR',
  'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK',
])

const EURO_LANGUAGES = new Set([
  'de', 'el', 'es', 'et', 'fi', 'fr', 'ga', 'hr', 'it', 'lt', 'lv', 'mt', 'nl', 'pt', 'sk', 'sl',
])

type StorageLike = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function isHomeCurrency(value: string): value is HomeCurrency {
  return (HOME_CURRENCIES as readonly string[]).includes(value)
}

export function homeCurrencyFromLocale(locale: string): HomeCurrency {
  let language = ''
  let region: string | null = null

  try {
    const parsed = new Intl.Locale(locale.trim().replace(/_/g, '-'))
    language = parsed.language.toLowerCase()
    region = parsed.region ? parsed.region.toUpperCase() : null
  } catch {
    return 'USD'
  }

  if (region === 'US') return 'USD'
  if (region === 'GB') return 'GBP'
  if (region === 'CA') return 'CAD'
  if (region === 'AU') return 'AUD'
  if (region && EURO_REGIONS.has(region)) return 'EUR'
  if (!region && EURO_LANGUAGES.has(language)) return 'EUR'
  return 'USD'
}

export function readHomeCurrency(storage: StorageLike, locale: string): HomeCurrency {
  const saved = storage.getItem(HOME_CURRENCY_KEY)
  if (saved && isHomeCurrency(saved)) return saved
  return homeCurrencyFromLocale(locale)
}

export function writeHomeCurrency(storage: StorageLike, currency: HomeCurrency): void {
  storage.setItem(HOME_CURRENCY_KEY, currency)
}
