import { countries, country, placesForCountry, type CatalogueCountry } from '../../data/catalogue'

export type CatalogueSlug = string

export type TripStop =
  | {
      kind: 'catalogue'
      slug: CatalogueSlug
      start: string
      end: string
    }
  | {
      kind: 'other'
      name: string
      start: string
      end: string
    }

export type ColombiaTrip = {
  v: 1
  stops: TripStop[]
}

export type TripErrorCode =
  | 'too-long'
  | 'bad-shape'
  | 'outside-colombia'
  | 'unknown-slug'
  | 'duplicate'
  | 'bad-name'
  | 'use-known-city'
  | 'bad-date'
  | 'reversed'
  | 'overlap'

export type TripField = 'name' | 'start' | 'end'

export type TripFailure = {
  ok: false
  code: TripErrorCode
  message: string
  index?: number
  field?: TripField
  slug?: CatalogueSlug
}

export type DecodeResult = { ok: true; trip: ColombiaTrip } | TripFailure

export type AddResult = { ok: true; trip: ColombiaTrip } | TripFailure

export type OpenedTrip =
  | { state: 'empty'; kept: false }
  | { state: 'ready'; trip: ColombiaTrip; kept: boolean }
  | { state: 'invalid'; code: TripErrorCode; message: string; kept: false }

export const MAX_TRIP_SEARCH_LENGTH = 1024
export const MAX_STOPS = 12
export const MAX_OTHER_NAME_LENGTH = 40

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const NAME_PATTERN = /^(?=.*\p{L})[\p{L}\p{N} '\u2019-]+$/u

type ListedPlace = { id: string; name: string; country: string; folded: string }

function listed(country: string): ListedPlace[] {
  return placesForCountry(country).map((place) => ({
    id: place.id,
    name: place.name,
    country: place.country,
    folded: foldName(place.name),
  }))
}

export const colombiaCountry: CatalogueCountry = publishedColombia()

function publishedColombia(): CatalogueCountry {
  const found = country('colombia')
  if (!found) throw new Error('Colombia is not published')
  return found
}

const COLOMBIA_NAMES = listed('colombia')
const OUTSIDE_NAMES = countries()
  .filter((country) => country.slug !== 'colombia')
  .flatMap((country) => listed(country.slug))

export const COLOMBIA_SLUGS = COLOMBIA_NAMES.map((place) => place.id)

const NAMES = new Map([...COLOMBIA_NAMES, ...OUTSIDE_NAMES].map((place) => [place.id, place.name]))

type DraftStop = {
  kind: 'catalogue' | 'other'
  slug: string
  name: string
  start: string
  end: string
  index: number
}

export function foldName(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('en-GB').replace(/\s+/g, ' ').trim()
}

export function cleanOtherName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}

export function encodeTrip(trip: ColombiaTrip): string {
  return trip.stops
    .map((stop) => {
      if (stop.kind === 'catalogue') {
        return stop.start ? `${stop.slug}.${stop.start}.${stop.end}` : stop.slug
      }
      const head = `o.${stop.name}`
      return stop.start ? `${head}.${stop.start}.${stop.end}` : head
    })
    .join('~')
}

export function tripPath(trip: ColombiaTrip): '/trip' | `/trip?stops=${string}` {
  const stops = encodeTrip(trip)
  if (!stops) return '/trip'
  return `/trip?${new URLSearchParams({ stops }).toString()}` as `/trip?stops=${string}`
}

export function searchForTrip(trip: ColombiaTrip): string {
  const path = tripPath(trip)
  return path === '/trip' ? '' : path.slice('/trip'.length)
}

export function decodeTripSearch(search: string): DecodeResult {
  if (search.length > MAX_TRIP_SEARCH_LENGTH) return failure('too-long')

  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  if (!params.has('stops')) return { ok: true, trip: { v: 1, stops: [] } }

  const raw = params.get('stops') ?? ''
  if (!raw) return failure('bad-shape')

  const tokens = raw.split('~')
  if (tokens.length > MAX_STOPS) return failure('too-long')

  const drafts: DraftStop[] = []
  for (const [index, token] of tokens.entries()) {
    const parsed = parseToken(token, index)
    if (!parsed.ok) return parsed
    drafts.push(parsed.stop)
  }

  return validateDrafts(drafts, { convertKnownCities: false })
}

export function validateTrip(trip: ColombiaTrip): DecodeResult {
  if (searchForTrip(trip).length > MAX_TRIP_SEARCH_LENGTH || trip.stops.length > MAX_STOPS) {
    return failure('too-long')
  }

  const drafts: DraftStop[] = trip.stops.map((stop, index) =>
    stop.kind === 'catalogue'
      ? { kind: 'catalogue', slug: stop.slug, name: NAMES.get(stop.slug) ?? stop.slug, start: stop.start, end: stop.end, index }
      : { kind: 'other', slug: '', name: stop.name, start: stop.start, end: stop.end, index },
  )

  return validateDrafts(drafts, { convertKnownCities: false })
}

export function commitDraft(trip: ColombiaTrip): DecodeResult {
  if (trip.stops.length > MAX_STOPS) return failure('too-long')

  const drafts: DraftStop[] = trip.stops.map((stop, index) =>
    stop.kind === 'catalogue'
      ? { kind: 'catalogue', slug: stop.slug, name: NAMES.get(stop.slug) ?? stop.slug, start: stop.start, end: stop.end, index }
      : { kind: 'other', slug: '', name: cleanOtherName(stop.name), start: stop.start, end: stop.end, index },
  )

  const converted = validateDrafts(drafts, { convertKnownCities: true })
  if (!converted.ok) return converted
  if (searchForTrip(converted.trip).length > MAX_TRIP_SEARCH_LENGTH) return failure('too-long')
  return converted
}

export function cityForDate(trip: ColombiaTrip, date: string): TripStop | null {
  if (trip.stops.length === 0) return null

  const dated = trip.stops.filter((stop) => stop.start && stop.end)
  if (dated.length === 0) return trip.stops[0]

  const started = dated.filter((stop) => stop.start <= date)
  if (started.length === 0) {
    return dated.reduce((earliest, stop) => (stop.start < earliest.start ? stop : earliest))
  }

  return started.reduce((latest, stop) => (stop.start >= latest.start ? stop : latest))
}

export function addCatalogueStop(trip: ColombiaTrip, slug: string): AddResult {
  const outside = outsideBySlug(slug)
  if (outside) return failure('outside-colombia', { name: outside.name, country: countryLabel(outside.country) })
  if (!isCatalogueSlug(slug)) return failure('unknown-slug')
  if (trip.stops.some((stop) => stop.kind === 'catalogue' && stop.slug === slug)) {
    return failure('duplicate', { name: NAMES.get(slug) ?? slug })
  }
  return {
    ok: true,
    trip: { v: 1, stops: [...trip.stops, { kind: 'catalogue', slug, start: '', end: '' }] },
  }
}

export function addOtherStop(trip: ColombiaTrip, name: string): AddResult {
  const cleaned = cleanOtherName(name)
  const named = nameIssue(cleaned)
  if (named) return named

  const folded = foldName(cleaned)
  const outside = outsideByName(folded)
  if (outside) return failure('outside-colombia', { name: outside.name, country: countryLabel(outside.country) })

  const known = COLOMBIA_NAMES.find((place) => place.folded === folded)
  if (known && isCatalogueSlug(known.id)) {
    return failure('use-known-city', { name: known.name, slug: known.id })
  }

  if (trip.stops.some((stop) => stop.kind === 'other' && foldName(stop.name) === folded)) {
    return failure('duplicate', { name: cleaned })
  }

  return {
    ok: true,
    trip: { v: 1, stops: [...trip.stops, { kind: 'other', name: cleaned, start: '', end: '' }] },
  }
}

export function moveStop(trip: ColombiaTrip, index: number, direction: -1 | 1): ColombiaTrip {
  const next = index + direction
  if (index < 0 || next < 0 || index >= trip.stops.length || next >= trip.stops.length) return trip
  const stops = [...trip.stops]
  const current = stops[index]
  stops[index] = stops[next]
  stops[next] = current
  return { v: 1, stops }
}

export function removeStop(trip: ColombiaTrip, index: number): ColombiaTrip {
  return { v: 1, stops: trip.stops.filter((_, stopIndex) => stopIndex !== index) }
}

export function withStopDates(
  trip: ColombiaTrip,
  index: number,
  start: string,
  end: string,
): { ok: true; trip: ColombiaTrip } | TripFailure {
  const stop = trip.stops[index]
  if (!stop) return failure('bad-shape')
  const issue = dateIssue({ ...stop, start, end, index, slug: stop.kind === 'catalogue' ? stop.slug : '', name: stopName(stop) })
  if (issue) return issue
  const stops = trip.stops.map((current, stopIndex) => (stopIndex === index ? { ...current, start, end } : current))
  return { ok: true, trip: { v: 1, stops } }
}

export function resolveOpening(search: string, stored: ColombiaTrip | null): OpenedTrip {
  const decoded = decodeTripSearch(search)
  if (!decoded.ok) return { state: 'invalid', code: decoded.code, message: decoded.message, kept: false }
  if (decoded.trip.stops.length === 0) {
    if (!stored) return { state: 'empty', kept: false }
    return { state: 'ready', trip: stored, kept: true }
  }
  const kept = stored !== null && encodeTrip(stored) === encodeTrip(decoded.trip)
  return { state: 'ready', trip: decoded.trip, kept }
}

export function formatDay(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`
}

export function formatDayName(iso: string): string {
  const full = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const [year, month, day] = iso.split('-')
  return `${Number(day)} ${full[Number(month) - 1]} ${year}`
}

export function formatStopWhen(stop: TripStop): string {
  const name = stopName(stop)
  if (!stop.start) return `${name}, dates not set`
  return `${name}, ${formatDay(stop.start)} to ${formatDay(stop.end)}`
}

export function formatTripSpan(trip: ColombiaTrip): string {
  const dated = trip.stops.filter((stop) => stop.start && stop.end)
  if (dated.length === 0) return 'dates not set'
  const start = dated.reduce((earliest, stop) => (stop.start < earliest ? stop.start : earliest), dated[0].start)
  const end = dated.reduce((latest, stop) => (stop.end > latest ? stop.end : latest), dated[0].end)
  return `${formatDay(start)} to ${formatDay(end)}`
}

export function formatTripCities(trip: ColombiaTrip): string {
  return trip.stops.map((stop) => stopName(stop)).join(', ')
}

export function stopName(stop: Pick<TripStop, 'kind'> & { slug?: string; name?: string }): string {
  if (stop.kind === 'other') return stop.name ?? 'Other'
  return NAMES.get(stop.slug ?? '') ?? 'Other'
}

export type NightStop =
  | { kind: 'catalogue'; slug: CatalogueSlug; nights: number }
  | { kind: 'other'; name: string; nights: number }

export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number)
  return isoFromUtc(new Date(Date.UTC(year, month - 1, day + days)))
}

export function nightsBetween(start: string, end: string): number {
  if (!start || !end) return 0
  const from = Date.UTC(...parts(start))
  const to = Date.UTC(...parts(end))
  return Math.round((to - from) / 86_400_000)
}

export function tripFromNights(start: string, stops: NightStop[]): ColombiaTrip {
  let cursor = start
  return {
    v: 1,
    stops: stops.map((stop) => {
      if (!start || stop.nights <= 0) {
        return stop.kind === 'catalogue'
          ? { kind: 'catalogue', slug: stop.slug, start: '', end: '' }
          : { kind: 'other', name: stop.name, start: '', end: '' }
      }
      const end = addDays(cursor, stop.nights)
      const dated =
        stop.kind === 'catalogue'
          ? { kind: 'catalogue' as const, slug: stop.slug, start: cursor, end }
          : { kind: 'other' as const, name: stop.name, start: cursor, end }
      cursor = end
      return dated
    }),
  }
}

export function nightsFromTrip(trip: ColombiaTrip): { start: string; end: string; stops: NightStop[] } {
  const dated = trip.stops.filter((stop) => stop.start && stop.end)
  const start = dated.reduce((earliest, stop) => (stop.start < earliest ? stop.start : earliest), dated[0]?.start ?? '')
  const end = dated.reduce((latest, stop) => (stop.end > latest ? stop.end : latest), dated[0]?.end ?? '')
  return {
    start,
    end,
    stops: trip.stops.map((stop) =>
      stop.kind === 'catalogue'
        ? { kind: 'catalogue', slug: stop.slug, nights: nightsBetween(stop.start, stop.end) }
        : { kind: 'other', name: stop.name, nights: nightsBetween(stop.start, stop.end) },
    ),
  }
}

function parts(iso: string): [number, number, number] {
  const [year, month, day] = iso.split('-').map(Number)
  return [year, month - 1, day]
}

function isoFromUtc(utc: Date): string {
  const year = utc.getUTCFullYear()
  const month = String(utc.getUTCMonth() + 1).padStart(2, '0')
  const day = String(utc.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseToken(token: string, index: number): { ok: true; stop: DraftStop } | TripFailure {
  const parts = token.split('.')
  if (parts[0] === 'o') {
    if (parts.length === 2) {
      return { ok: true, stop: { kind: 'other', slug: '', name: parts[1], start: '', end: '', index } }
    }
    if (parts.length === 4) {
      return { ok: true, stop: { kind: 'other', slug: '', name: parts[1], start: parts[2], end: parts[3], index } }
    }
    return failure('bad-shape', { index })
  }

  if (parts.length === 1) {
    return { ok: true, stop: { kind: 'catalogue', slug: parts[0], name: NAMES.get(parts[0]) ?? parts[0], start: '', end: '', index } }
  }
  if (parts.length === 3) {
    return {
      ok: true,
      stop: { kind: 'catalogue', slug: parts[0], name: NAMES.get(parts[0]) ?? parts[0], start: parts[1], end: parts[2], index },
    }
  }
  return failure('bad-shape', { index })
}

function validateDrafts(drafts: DraftStop[], options: { convertKnownCities: boolean }): DecodeResult {
  for (const stop of drafts) {
    if (stop.kind === 'catalogue') {
      const outside = outsideBySlug(stop.slug)
      if (outside) {
        return failure('outside-colombia', { index: stop.index, name: outside.name, country: countryLabel(outside.country) })
      }
    }
    if (stop.kind === 'other') {
      const outside = outsideByName(foldName(stop.name))
      if (outside) {
        return failure('outside-colombia', {
          index: stop.index,
          field: 'name',
          name: outside.name,
          country: countryLabel(outside.country),
        })
      }
    }
  }

  for (const stop of drafts) {
    if (stop.kind === 'catalogue' && !isCatalogueSlug(stop.slug) && !outsideBySlug(stop.slug)) {
      return failure('unknown-slug', { index: stop.index })
    }
  }

  const seenSlugs = new Set<string>()
  const seenOther = new Set<string>()
  for (const stop of drafts) {
    if (stop.kind === 'catalogue') {
      if (seenSlugs.has(stop.slug)) {
        return failure('duplicate', { index: stop.index, name: NAMES.get(stop.slug) ?? stop.slug })
      }
      seenSlugs.add(stop.slug)
      continue
    }
    const folded = foldName(stop.name)
    if (seenOther.has(folded)) return failure('duplicate', { index: stop.index, field: 'name', name: stop.name })
    seenOther.add(folded)
  }

  for (const stop of drafts) {
    if (stop.kind !== 'other') continue
    const issue = nameIssue(stop.name, stop.index)
    if (issue) return issue
  }

  const stops: TripStop[] = []
  const taken = new Set<CatalogueSlug>()
  for (const stop of drafts) {
    if (stop.kind === 'catalogue' && isCatalogueSlug(stop.slug)) {
      taken.add(stop.slug)
      stops.push({ kind: 'catalogue', slug: stop.slug, start: stop.start, end: stop.end })
      continue
    }

    const known = COLOMBIA_NAMES.find((place) => place.folded === foldName(stop.name))
    if (known && isCatalogueSlug(known.id)) {
      if (options.convertKnownCities) {
        if (taken.has(known.id)) {
          return failure('duplicate', { index: stop.index, field: 'name', name: known.name })
        }
        taken.add(known.id)
        stops.push({ kind: 'catalogue', slug: known.id, start: stop.start, end: stop.end })
        continue
      }
      return failure('use-known-city', { index: stop.index, field: 'name', name: known.name, slug: known.id })
    }

    stops.push({ kind: 'other', name: stop.name, start: stop.start, end: stop.end })
  }

  for (const [index, stop] of stops.entries()) {
    const issue = dateIssue({
      kind: stop.kind,
      slug: stop.kind === 'catalogue' ? stop.slug : '',
      name: stopName(stop),
      start: stop.start,
      end: stop.end,
      index,
    })
    if (issue) return issue
  }

  const dated = stops
    .map((stop, index) => ({ stop, index }))
    .filter(({ stop }) => stop.start && stop.end)
    .sort((a, b) => a.stop.start.localeCompare(b.stop.start) || a.index - b.index)

  for (let cursor = 1; cursor < dated.length; cursor += 1) {
    const previous = dated[cursor - 1]
    const next = dated[cursor]
    if (next.stop.start < previous.stop.end) {
      return failure('overlap', {
        index: next.index,
        field: 'start',
        name: stopName(next.stop),
        other: stopName(previous.stop),
      })
    }
  }

  return { ok: true, trip: { v: 1, stops } }
}

function dateIssue(stop: DraftStop): TripFailure | null {
  const startSet = stop.start !== ''
  const endSet = stop.end !== ''
  if (!startSet && !endSet) return null
  const name = stop.kind === 'catalogue' ? NAMES.get(stop.slug) ?? stop.name : stop.name
  if (startSet !== endSet) return failure('bad-date', { index: stop.index, field: startSet ? 'end' : 'start', name })
  if (!isRealDate(stop.start)) return failure('bad-date', { index: stop.index, field: 'start', name })
  if (!isRealDate(stop.end)) return failure('bad-date', { index: stop.index, field: 'end', name })
  if (stop.end < stop.start) return failure('reversed', { index: stop.index, field: 'end', name })
  return null
}

function nameIssue(name: string, index?: number): TripFailure | null {
  if (name.length < 1 || name.length > MAX_OTHER_NAME_LENGTH || !NAME_PATTERN.test(name)) {
    return failure('bad-name', { index, field: 'name' })
  }
  return null
}

function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const utc = new Date(Date.UTC(year, month - 1, day))
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day
}

function isCatalogueSlug(value: string): boolean {
  return COLOMBIA_SLUGS.includes(value)
}

function outsideBySlug(slug: string): ListedPlace | undefined {
  return OUTSIDE_NAMES.find((place) => place.id === slug)
}

function outsideByName(folded: string): ListedPlace | undefined {
  return OUTSIDE_NAMES.find((place) => place.folded === folded)
}

function countryLabel(slug: string): string {
  return countries().find((country) => country.slug === slug)?.name ?? slug
}

function failure(
  code: TripErrorCode,
  detail: { index?: number; field?: TripField; name?: string; other?: string; slug?: CatalogueSlug; country?: string } = {},
): TripFailure {
  return {
    ok: false,
    code,
    message: messageFor(code, detail.name, detail.other, detail.country),
    index: detail.index,
    field: detail.field,
    slug: detail.slug,
  }
}

function messageFor(code: TripErrorCode, name = 'This place', other = 'the previous place', country = 'Peru'): string {
  switch (code) {
    case 'too-long':
      return 'This link is too long to be a trip.'
    case 'bad-shape':
      return 'This link is not a trip.'
    case 'outside-colombia':
      return `${name} stays on the ${country} converter. This trip is Colombia only.`
    case 'unknown-slug':
      return 'This link names a place the trip does not know.'
    case 'duplicate':
      return `${name} is listed twice.`
    case 'bad-name':
      return 'Use a place name of up to 40 letters.'
    case 'use-known-city':
      return `${name} already has a guide. Add ${name}, not a new place.`
    case 'bad-date':
      return `The dates for ${name} are not a real day.`
    case 'reversed':
      return `${name} ends before it starts.`
    case 'overlap':
      return `${name} starts before ${other} ends. Use the travel day as the end of one city and the start of the next.`
  }
}
