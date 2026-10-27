import { validateTrip, type ColombiaTrip } from './colombia-trip'

export const COLOMBIA_TRIP_STORAGE_KEY = 'trip-money.colombia-trip.v1'

export type StoredTripRead =
  | { state: 'empty' }
  | { state: 'ok'; trip: ColombiaTrip }
  | { state: 'invalid' }

type TripStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function readStoredTrip(storage: Pick<Storage, 'getItem'> = localStorage): StoredTripRead {
  const raw = storage.getItem(COLOMBIA_TRIP_STORAGE_KEY)
  if (raw === null) return { state: 'empty' }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { state: 'invalid' }
  }

  if (!looksLikeTrip(parsed)) return { state: 'invalid' }
  const validated = validateTrip(parsed)
  if (!validated.ok) return { state: 'invalid' }
  return { state: 'ok', trip: validated.trip }
}

export function writeStoredTrip(trip: ColombiaTrip, storage: Pick<Storage, 'setItem'> = localStorage): void {
  storage.setItem(COLOMBIA_TRIP_STORAGE_KEY, JSON.stringify(trip))
}

export function clearStoredTrip(storage: Pick<Storage, 'removeItem'> = localStorage): void {
  storage.removeItem(COLOMBIA_TRIP_STORAGE_KEY)
}

function looksLikeTrip(value: unknown): value is ColombiaTrip {
  if (!value || typeof value !== 'object') return false
  const record = value as { v?: unknown; stops?: unknown }
  if (record.v !== 1 || !Array.isArray(record.stops)) return false
  return record.stops.every((stop) => {
    if (!stop || typeof stop !== 'object') return false
    const row = stop as { kind?: unknown; slug?: unknown; name?: unknown; start?: unknown; end?: unknown }
    if (typeof row.start !== 'string' || typeof row.end !== 'string') return false
    if (row.kind === 'catalogue') return typeof row.slug === 'string'
    if (row.kind === 'other') return typeof row.name === 'string'
    return false
  })
}

export type { TripStorage }
