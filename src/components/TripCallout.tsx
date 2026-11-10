import { useId } from 'react'
import {
  cityForDate,
  formatTripCities,
  formatTripSpan,
  tripPath,
  type CatalogueSlug,
  type Trip,
} from '../features/trip/trip'
import { placeBySlug } from '../data/catalogue'
import { todayOnThisPhone } from '../features/trip/today'
import type { StoredTripRead } from '../features/trip/trip-storage'

export const TRIP_BENEFITS =
  'Price guides and budgeting for every stop, ready to share with your travel buddies.'

const PLACE_OFFER =
  'Keep these guides on this phone and send them to the people going with you.'

type TripCalloutProps = {
  stored: StoredTripRead
  page: 'hub' | CatalogueSlug
  onOpen: (intent: 'start' | 'add' | 'edit') => void
}

export function TripCallout({ stored, page, onOpen }: TripCalloutProps) {
  const titleId = useId()
  const copyId = useId()
  const trip = stored.state === 'ok' ? stored.trip : null
  const stop = page === 'hub' ? null : placeBySlug(page)
  const missing = Boolean(trip && stop && !includesCity(trip, stop.id))
  const viewing = Boolean(trip && page === 'hub')
  const title = !trip ? 'Plan a trip' : viewing ? 'View your trip' : `Trip: ${formatTripSpan(trip)}`
  const copy = !trip
    ? page === 'hub'
      ? TRIP_BENEFITS
      : PLACE_OFFER
    : missing && stop
      ? `Add ${stop.name} to your trip`
      : 'Edit cities and nights, then send it to the people going with you.'
  const today = trip ? cityForDate(trip, todayOnThisPhone()) : null
  const todayPlace = today?.kind === 'catalogue' ? placeBySlug(today.slug) : null
  const prompt = {
    className: 'trip-prompt',
    'aria-labelledby': titleId,
    'aria-describedby': copyId,
  } as const

  const promptBody = (
    <>
      <TripMark />
      <span className="trip-prompt-text">
        <span id={titleId} className="trip-prompt-title">
          {title}
        </span>
        <span id={copyId} className="trip-prompt-copy">
          {viewing && trip ? (
            <>
              <span>{formatTripSpan(trip)}</span>
              <span>{formatTripCities(trip)}</span>
            </>
          ) : (
            copy
          )}
        </span>
      </span>
    </>
  )

  return (
    <div className="trip-callout">
      {viewing && trip ? (
        <a {...prompt} href={tripPath(trip)}>
          {promptBody}
        </a>
      ) : (
        <button
          type="button"
          {...prompt}
          onClick={() => onOpen(trip ? (missing ? 'add' : 'edit') : 'start')}
        >
          {promptBody}
        </button>
      )}
      {todayPlace && page !== todayPlace.id ? (
        <a className="trip-today" href={`/${todayPlace.country}/${todayPlace.id}`}>
          {`Prices for today in ${todayPlace.name}`}
        </a>
      ) : null}
      {today?.kind === 'other' ? (
        <p className="trip-today">{`Today is ${today.name}. There's no price guide for it.`}</p>
      ) : null}
    </div>
  )
}

function TripMark() {
  return (
    <span className="trip-prompt-mark" aria-hidden="true">
      <img src="/plan-trip.png" alt="" width="48" height="48" />
    </span>
  )
}

function includesCity(trip: Trip, slug: CatalogueSlug): boolean {
  return trip.stops.some((stop) => stop.kind === 'catalogue' && stop.slug === slug)
}
