import { describe, expect, it } from 'vitest'
import {
  addCatalogueStop,
  addOtherStop,
  cityForDate,
  commitDraft,
  decodeTripSearch,
  encodeTrip,
  formatStopWhen,
  formatTripCities,
  formatTripSpan,
  moveStop,
  removeStop,
  resolveOpening,
  tripPath,
  tripFromNights,
  nightsBetween,
  nightsFromTrip,
  addDays,
  withStopDates,
  validateTrip,
  type Trip,
} from './trip'
import { countries, placesForCountry } from '../../data/catalogue'

function placeSlugs(): string[] {
  return countries().flatMap((country) => placesForCountry(country.slug).map((place) => place.id))
}

const empty: Trip = { v: 1, stops: [] }

function dated(search: string): Trip {
  const decoded = decodeTripSearch(`?stops=${search}`)
  if (!decoded.ok) throw new Error(decoded.message)
  return decoded.trip
}

describe('cityForDate', () => {
  const shared = 'bogota.2026-11-01.2026-11-04~cartagena.2026-11-04.2026-11-08'

  it('follows the arriving city on a shared travel day', () => {
    expect(cityForDate(dated(shared), '2026-11-04')?.kind).toBe('catalogue')
    expect(cityForDate(dated(shared), '2026-11-04')).toMatchObject({ slug: 'cartagena' })
  })

  it('stays on the city that covers the day', () => {
    expect(cityForDate(dated(shared), '2026-11-03')).toMatchObject({ slug: 'bogota' })
  })

  it('uses the earliest dated city before the trip and the last after it', () => {
    expect(cityForDate(dated(shared), '2026-10-31')).toMatchObject({ slug: 'bogota' })
    expect(cityForDate(dated(shared), '2026-11-10')).toMatchObject({ slug: 'cartagena' })
  })

  it('stays on the previous city during a gap', () => {
    const gap = 'bogota.2026-11-01.2026-11-02~cartagena.2026-11-05.2026-11-08'
    expect(cityForDate(dated(gap), '2026-11-03')).toMatchObject({ slug: 'bogota' })
  })

  it('follows dates even when the list is not in date order', () => {
    const reversed = 'cartagena.2026-11-04.2026-11-08~bogota.2026-11-01.2026-11-04'
    const trip = dated(reversed)
    expect(cityForDate(trip, '2026-11-02')).toMatchObject({ slug: 'bogota' })
    expect(encodeTrip(trip).startsWith('cartagena')).toBe(true)
  })

  it('uses the first stop when nothing is dated', () => {
    expect(cityForDate(dated('bogota'), '2026-11-02')).toMatchObject({ slug: 'bogota' })
  })

  it('returns an Other stop without substituting a catalogue city', () => {
    const trip = dated('o.Villa de Leyva')
    expect(cityForDate(trip, '2026-11-02')).toMatchObject({ kind: 'other', name: 'Villa de Leyva' })
    expect(encodeTrip(trip)).toBe('o.Villa de Leyva')
  })

  it('returns null when the trip has no stops', () => {
    expect(cityForDate(empty, '2026-11-02')).toBeNull()
  })
})

describe('decodeTripSearch', () => {
  it('rejects the shapes in the spec table', () => {
    expect(decodeTripSearch('?stops=bogota.2026-11-04.2026-11-01')).toMatchObject({ code: 'reversed' })
    expect(decodeTripSearch('?stops=bogota.2026-11-01.2026-11-06~cartagena.2026-11-04.2026-11-08')).toMatchObject({
      code: 'overlap',
      message: 'Cartagena starts before Bogotá ends. Use the travel day as the end of one city and the start of the next.',
    })
    expect(decodeTripSearch('?stops=o.Cusco')).toMatchObject({ code: 'use-known-city', slug: 'cusco' })
    expect(decodeTripSearch('?stops=o.Niseko')).toMatchObject({ code: 'use-known-city', slug: 'niseko' })
    expect(decodeTripSearch('?stops=paris.2026-11-01.2026-11-04')).toMatchObject({ code: 'unknown-slug' })
    expect(decodeTripSearch('?stops=o.Paris').ok).toBe(true)
    expect(decodeTripSearch('?stops=o.Bogotá')).toMatchObject({
      code: 'use-known-city',
      message: 'Bogotá already has a guide. Add Bogotá, not a new place.',
    })
    expect(decodeTripSearch('?stops=bogota.2026-11-01.2026-11-04~bogota.2026-11-08.2026-11-10')).toMatchObject({
      code: 'duplicate',
      message: 'Bogotá is listed twice.',
    })
    expect(decodeTripSearch('?stops=o.Villa de Leyva~o.villa de leyva')).toMatchObject({ code: 'duplicate' })
    expect(decodeTripSearch('?stops=bogota.2026-02-31.2026-03-02')).toMatchObject({ code: 'bad-date' })
    expect(decodeTripSearch('?stops=o.')).toMatchObject({ code: 'bad-name' })
    expect(decodeTripSearch('?stops=o.This name is deliberately longer than forty characters')).toMatchObject({
      code: 'bad-name',
    })
  })

  it('rejects an empty stops value, one date, and too many stops', () => {
    expect(decodeTripSearch('?stops=')).toMatchObject({ code: 'bad-shape' })
    expect(decodeTripSearch('?stops=bogota.2026-11-01')).toMatchObject({ code: 'bad-shape' })
    const many = Array.from({ length: 21 }, (_, index) => `o.Town ${'abcdefghijklmnopqrstu'[index]}`).join('~')
    expect(decodeTripSearch(`?stops=${many}`)).toMatchObject({ code: 'too-long' })
    expect(decodeTripSearch(`?${'x'.repeat(1024)}`)).toMatchObject({ code: 'too-long' })
  })

  it('treats a missing stops parameter as an empty trip and ignores other parameters', () => {
    expect(decodeTripSearch('')).toEqual({ ok: true, trip: empty })
    expect(decodeTripSearch('?foo=1')).toEqual({ ok: true, trip: empty })
    const decoded = decodeTripSearch('?stops=bogota&currency=usd')
    expect(decoded.ok && encodeTrip(decoded.trip)).toBe('bogota')
  })
})

describe('a trip across countries', () => {
  it('decodes a Cusco then Bogotá trip in that order and round-trips it', () => {
    const search = '?stops=cusco.2026-12-03.2026-12-08~bogota.2026-12-08.2026-12-11'
    const decoded = decodeTripSearch(search)
    expect(decoded.ok && decoded.trip.stops.map((stop) => stop.kind === 'catalogue' && stop.slug)).toEqual(['cusco', 'bogota'])
    const again = decoded.ok ? decodeTripSearch(tripPath(decoded.trip).slice('/trip'.length)) : decoded
    expect(again.ok && encodeTrip(again.trip)).toBe(search.slice('?stops='.length))
    expect(decoded.ok && formatTripCities(decoded.trip)).toBe('Cusco, Bogotá')
    expect(decoded.ok && cityForDate(decoded.trip, '2026-12-09')).toMatchObject({ slug: 'bogota' })
    expect(decoded.ok && cityForDate(decoded.trip, '2026-12-08')).toMatchObject({ slug: 'bogota' })
  })

  it('accepts treks and Japan places, and still refuses a slug the catalogue does not know', () => {
    expect(decodeTripSearch('?stops=kyoto').ok).toBe(true)
    expect(decodeTripSearch('?stops=niseko~salkantay').ok).toBe(true)
    expect(decodeTripSearch('?stops=paris')).toMatchObject({ code: 'unknown-slug' })
  })

  it('keeps an Other stop in a country the catalogue does not publish', () => {
    const decoded = decodeTripSearch('?stops=cusco.2026-12-03.2026-12-08~o.Quito.2026-12-08.2026-12-11~bogota.2026-12-11.2026-12-14')
    expect(decoded.ok && decoded.trip.stops[1]).toEqual({ kind: 'other', name: 'Quito', start: '2026-12-08', end: '2026-12-11' })
    expect(decoded.ok && cityForDate(decoded.trip, '2026-12-09')).toMatchObject({ kind: 'other', name: 'Quito' })
  })

  it('refuses a published place from any country as an Other in a link, and converts it on save', () => {
    for (const [name, slug] of [['Cusco', 'cusco'], ['Niseko', 'niseko'], ['Salkantay Trek', 'salkantay']]) {
      expect(decodeTripSearch(`?stops=o.${name}`)).toMatchObject({
        code: 'use-known-city',
        message: `${name} already has a guide. Add ${name}, not a new place.`,
        slug,
      })
      const saved = commitDraft({ v: 1, stops: [{ kind: 'other', name: name.toLowerCase(), start: '', end: '' }] })
      expect(saved.ok && saved.trip.stops[0]).toEqual({ kind: 'catalogue', slug, start: '', end: '' })
    }
  })

  it('opens an old Colombia link unchanged', () => {
    const old = 'bogota.2026-11-01.2026-11-04~o.Santa Marta Bay'
    const decoded = decodeTripSearch(`?stops=${old}`)
    expect(decoded.ok && encodeTrip(decoded.trip)).toBe(old)
  })

  it('accepts 20 dated catalogue stops and refuses 21 as too long', () => {
    const slugs = placeSlugs().slice(0, 21)
    expect(slugs).toHaveLength(21)
    const trip = tripFromNights(
      '2026-12-01',
      slugs.slice(0, 20).map((slug) => ({ kind: 'catalogue' as const, slug, nights: 1 })),
    )
    expect(validateTrip(trip).ok).toBe(true)
    const again = decodeTripSearch(tripPath(trip).slice('/trip'.length))
    expect(again.ok && encodeTrip(again.trip)).toBe(encodeTrip(trip))
    const longer = tripFromNights('2026-12-01', slugs.map((slug) => ({ kind: 'catalogue' as const, slug, nights: 1 })))
    expect(decodeTripSearch(`?stops=${encodeTrip(longer)}`)).toMatchObject({ code: 'too-long' })
    expect(validateTrip(longer)).toMatchObject({ code: 'too-long' })
  })
})

describe('encodeTrip', () => {
  it('round-trips an accented Other name and a list that is not in date order', () => {
    const trip: Trip = {
      v: 1,
      stops: [
        { kind: 'other', name: 'Santa María', start: '2026-11-08', end: '2026-11-10' },
        { kind: 'catalogue', slug: 'bogota', start: '2026-11-01', end: '2026-11-04' },
      ],
    }
    const again = decodeTripSearch(tripPath(trip).slice('/trip'.length))
    expect(again.ok && encodeTrip(again.trip)).toBe(encodeTrip(trip))
    expect(encodeTrip(trip).startsWith('o.Santa María')).toBe(true)
  })

  it('builds the query once, so a space is not double encoded', () => {
    const trip: Trip = {
      v: 1,
      stops: [{ kind: 'other', name: 'Villa de Leyva', start: '', end: '' }],
    }
    const path = tripPath(trip)
    expect(path).not.toContain('%2520')
    const params = new URLSearchParams(path.slice('/trip?'.length))
    expect(params.get('stops')).toBe('o.Villa de Leyva')
  })

  it('encodes an empty trip as an empty string and a bare path', () => {
    expect(encodeTrip(empty)).toBe('')
    expect(tripPath(empty)).toBe('/trip')
  })
})

describe('editing stops', () => {
  it('appends a catalogue place from any country once, and refuses an unknown slug', () => {
    const once = addCatalogueStop(empty, 'cusco')
    expect(once.ok && encodeTrip(once.trip)).toBe('cusco')
    const both = once.ok ? addCatalogueStop(once.trip, 'bogota') : once
    expect(both.ok && encodeTrip(both.trip)).toBe('cusco~bogota')
    const twice = once.ok ? addCatalogueStop(once.trip, 'cusco') : once
    expect(twice).toMatchObject({ ok: false, code: 'duplicate' })
    expect(addCatalogueStop(empty, 'paris')).toMatchObject({ ok: false, code: 'unknown-slug' })
  })

  it('names Other, and reports a known city instead of converting it', () => {
    const known = addOtherStop(empty, 'Bogotá')
    expect(known).toMatchObject({ ok: false, code: 'use-known-city', slug: 'bogota' })
    expect(addOtherStop(empty, 'Kyoto')).toMatchObject({ ok: false, code: 'use-known-city', slug: 'kyoto' })
    const added = addOtherStop(empty, '  Villa   de Leyva ')
    expect(added.ok && added.trip.stops[0]).toMatchObject({ kind: 'other', name: 'Villa de Leyva' })
  })

  it('swaps neighbours without changing the city for a covered day', () => {
    const trip = dated('bogota.2026-11-01.2026-11-04~cartagena.2026-11-04.2026-11-08')
    const moved = moveStop(trip, 1, -1)
    expect(encodeTrip(moved).startsWith('cartagena')).toBe(true)
    expect(cityForDate(moved, '2026-11-03')).toMatchObject({ slug: 'bogota' })
    expect(encodeTrip(moveStop(trip, 0, -1))).toBe(encodeTrip(trip))
  })

  it('removes a stop and rejects a reversed date on one row', () => {
    const trip = dated('bogota~cartagena')
    expect(encodeTrip(removeStop(trip, 0))).toBe('cartagena')
    expect(withStopDates(trip, 0, '2026-11-04', '2026-11-01')).toMatchObject({ ok: false, code: 'reversed' })
    const datedStop = withStopDates(trip, 0, '2026-11-01', '2026-11-04')
    expect(datedStop.ok && encodeTrip(datedStop.trip)).toBe('bogota.2026-11-01.2026-11-04~cartagena')
  })

  it('converts a known city on save, and leaves a URL that does the same as an error', () => {
    const draft: Trip = {
      v: 1,
      stops: [{ kind: 'other', name: 'Bogota', start: '', end: '' }],
    }
    const saved = commitDraft(draft)
    expect(saved.ok && saved.trip.stops[0]).toMatchObject({ kind: 'catalogue', slug: 'bogota' })
    expect(decodeTripSearch('?stops=o.Bogota').ok).toBe(false)
  })
})

describe('resolveOpening', () => {
  const saved = dated('bogota.2026-11-01.2026-11-04')

  it('covers the five opening rows', () => {
    expect(resolveOpening('', null)).toEqual({ state: 'empty', kept: false })
    const openedSaved = resolveOpening('', saved)
    expect(openedSaved).toMatchObject({ state: 'ready', kept: true })
    expect(openedSaved.state === 'ready' && encodeTrip(openedSaved.trip)).toBe(encodeTrip(saved))

    const urlTrip = resolveOpening('?stops=cartagena', null)
    expect(urlTrip.state === 'ready' && encodeTrip(urlTrip.trip)).toBe('cartagena')
    expect(urlTrip).toMatchObject({ kept: false })

    const different = resolveOpening('?stops=cartagena', saved)
    expect(different).toMatchObject({ kept: false })

    const same = resolveOpening(tripPath(saved).slice('/trip'.length), saved)
    expect(same).toMatchObject({ state: 'ready', kept: true })

    expect(resolveOpening('?stops=bogota.2026-11-04.2026-11-01', saved)).toMatchObject({
      state: 'invalid',
      kept: false,
    })
  })
})

describe('nights and trip dates', () => {
  it('turns a start day and night counts into inclusive city dates', () => {
    const trip = tripFromNights('2026-11-01', [
      { kind: 'catalogue', slug: 'bogota', nights: 3 },
      { kind: 'other', name: 'Villa de Leyva', nights: 4 },
    ])
    expect(encodeTrip(trip)).toBe('bogota.2026-11-01.2026-11-04~o.Villa de Leyva.2026-11-04.2026-11-08')
    expect(nightsBetween('2026-11-01', '2026-11-04')).toBe(3)
    expect(addDays('2026-11-01', 3)).toBe('2026-11-04')
  })

  it('reads night counts back from a dated trip', () => {
    const plan = nightsFromTrip(dated('cartagena.2026-11-04.2026-11-08~bogota.2026-11-01.2026-11-04'))
    expect(plan.start).toBe('2026-11-01')
    expect(plan.end).toBe('2026-11-08')
    expect(plan.stops).toEqual([
      { kind: 'catalogue', slug: 'cartagena', nights: 4 },
      { kind: 'catalogue', slug: 'bogota', nights: 3 },
    ])
  })
})

describe('formatTripSpan', () => {
  it('uses the earliest start and the latest end, not list order', () => {
    const trip = dated('cartagena.2026-11-04.2026-11-08~bogota.2026-11-01.2026-11-04')
    expect(formatTripSpan(trip)).toBe('1 Nov 2026 to 8 Nov 2026')
    expect(formatStopWhen(trip.stops[1])).toBe('Bogotá, 1 Nov 2026 to 4 Nov 2026')
  })

  it('says dates are not set when no stop is dated', () => {
    expect(formatTripSpan(dated('bogota'))).toBe('dates not set')
    expect(formatStopWhen(dated('o.Villa de Leyva').stops[0])).toBe('Villa de Leyva, dates not set')
  })
})

describe('formatTripCities', () => {
  it('lists stop names in trip order, including Other', () => {
    const trip = dated('cartagena.2026-11-04.2026-11-08~bogota.2026-11-01.2026-11-04~o.Villa de Leyva')
    expect(formatTripCities(trip)).toBe('Cartagena, Bogotá, Villa de Leyva')
  })
})
