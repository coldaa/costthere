import { FALLBACK_RATES, type RateSnapshot } from './fallback-rates'

export { FALLBACK_RATES, type RateSnapshot }

export type RateStatus = 'live' | 'offline' | 'updating' | 'unavailable'
export type RateSource = 'network' | 'cache' | 'fallback'

export type RateState = {
  snapshot: RateSnapshot | null
  status: RateStatus
  source: RateSource | null
}

export type StorageLike = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export const RATE_URL = 'https://api.frankfurter.dev/v2/rates?base=usd&quotes=cop,pen,gbp,eur,cad,aud,jpy,vnd'
export const STORAGE_KEY = 'trip-money-rates'
const FETCH_TIMEOUT_MS = 4000

type FrankfurterRow = {
  date?: unknown
  quote?: unknown
  rate?: unknown
}

export function parseFrankfurterRates(payload: unknown, fetchedAt: string): RateSnapshot {
  if (!Array.isArray(payload)) {
    throw new Error('Exchange rate response was not a list')
  }

  const rows = payload as FrankfurterRow[]
  const cop = findRate(rows, 'COP')
  const pen = findRate(rows, 'PEN')
  const gbp = findRate(rows, 'GBP')
  const eur = findRate(rows, 'EUR')
  const cad = findRate(rows, 'CAD')
  const aud = findRate(rows, 'AUD')
  const jpy = findRate(rows, 'JPY')
  const vnd = findRate(rows, 'VND')
  const date = typeof rows[0]?.date === 'string' ? rows[0].date : null

  if (!date || !cop || !pen || !gbp || !eur || !cad || !aud || !jpy || !vnd) {
    throw new Error('Exchange rate response was missing a USD quote')
  }

  return { date, fetchedAt, cop, pen, gbp, eur, cad, aud, jpy, vnd }
}

export function readCachedRates(storage: StorageLike): RateSnapshot | null {
  const raw = storage.getItem(STORAGE_KEY)
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as Partial<RateSnapshot>
    const quotes = [parsed.cop, parsed.pen, parsed.gbp, parsed.eur, parsed.cad, parsed.aud, parsed.jpy, parsed.vnd]
    if (
      typeof parsed.date === 'string' &&
      typeof parsed.fetchedAt === 'string' &&
      quotes.every((quote) => typeof quote === 'number' && quote > 0)
    ) {
      return parsed as RateSnapshot
    }
  } catch {
    return null
  }

  return null
}

export function writeCachedRates(storage: StorageLike, snapshot: RateSnapshot): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
}

type LoadRatesOptions = {
  fetchFn?: typeof fetch
  storage?: StorageLike
  online?: boolean
  now?: () => Date
  fallback?: RateSnapshot
}

export async function loadRates(options: LoadRatesOptions = {}): Promise<RateState> {
  const fetchFn = options.fetchFn ?? fetch
  const storage = options.storage ?? window.localStorage
  const online = options.online ?? navigator.onLine
  const now = options.now ?? (() => new Date())
  const fallback = options.fallback ?? FALLBACK_RATES
  const cached = readCachedRates(storage)
  const seeded = cached ?? fallback
  const seedSource: RateSource = cached ? 'cache' : 'fallback'

  if (!online) {
    return { snapshot: seeded, status: 'offline', source: seedSource }
  }

  try {
    const payload = await fetchJson(fetchFn, RATE_URL)
    if (Array.isArray(payload) && payload.length === 0) {
      if (cached) return { snapshot: cached, status: 'offline', source: 'cache' }
      return { snapshot: null, status: 'unavailable', source: null }
    }
    const snapshot = parseFrankfurterRates(payload, now().toISOString())
    writeCachedRates(storage, snapshot)
    return { snapshot, status: 'live', source: 'network' }
  } catch {
    return { snapshot: seeded, status: 'offline', source: seedSource }
  }
}

function findRate(rows: FrankfurterRow[], quote: string): number | null {
  const row = rows.find((item) => item.quote === quote)
  return typeof row?.rate === 'number' && row.rate > 0 ? row.rate : null
}

async function fetchJson(fetchFn: typeof fetch, url: string): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

  try {
    const response = await fetchFn(url, { signal: controller.signal })
    if (!response.ok) {
      throw new Error(`Rate request failed with ${response.status}`)
    }
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}
