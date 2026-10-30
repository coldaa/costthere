import { useId } from 'react'
import {
  cityForDate,
  colombiaCountry,
  formatTripCities,
  formatTripSpan,
  tripPath,
  type CatalogueSlug,
  type ColombiaTrip,
} from '../features/trip/colombia-trip'
import { placesForCountry } from '../data/catalogue'
import { todayInCountryTz } from '../features/trip/today'
import type { StoredTripRead } from '../features/trip/trip-storage'

export const TRIP_BENEFITS =
  'Price guides and budgeting for every stop, ready to share with your travel buddies.'

const PLACE_OFFER =
  'Keep the Colombia guides on this phone and send them to the people going with you.'

type TripCalloutProps = {
  stored: StoredTripRead
  page: 'hub' | CatalogueSlug
  onOpen: (intent: 'start' | 'add' | 'edit') => void
}

export function TripCallout({ stored, page, onOpen }: TripCalloutProps) {
  const titleId = useId()
  const copyId = useId()
  const trip = stored.state === 'ok' ? stored.trip : null
  const stop = colombiaCatalogueStop(page)
  const missing = Boolean(trip && stop && !includesCity(trip, stop))
  const viewing = Boolean(trip && page === 'hub')
  const title = !trip ? 'Plan a trip' : viewing ? 'View your trip' : `Trip: ${formatTripSpan(trip)}`
  const copy = !trip
    ? page === 'hub'
      ? TRIP_BENEFITS
      : PLACE_OFFER
    : missing && stop
      ? `Add ${cityName(stop)} to your trip`
      : 'Edit cities and nights, then send it to the people going with you.'
  const today = trip ? cityForDate(trip, todayInCountryTz(colombiaCountry)) : null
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
      {today?.kind === 'catalogue' && page !== today.slug ? (
        <a className="trip-today" href={`/colombia/${today.slug}`}>
          {`Prices for today in ${cityName(today.slug)}`}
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
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="8.5" cy="8" r="2.2" />
        <circle cx="16" cy="9" r="1.7" />
        <path d="M3.8 18.2c.5-2.5 2.3-3.9 4.7-3.9s4.2 1.4 4.7 3.9" />
        <path d="M13.2 14.7c1.3-.4 2.6-.3 3.7.6.7.6 1.3 1.6 1.5 2.9" />
      </svg>
    </span>
  )
}

function colombiaCatalogueStop(page: 'hub' | CatalogueSlug): CatalogueSlug | null {
  if (page === 'hub') return null
  return placesForCountry('colombia').some((place) => place.id === page) ? page : null
}

function includesCity(trip: ColombiaTrip, slug: CatalogueSlug): boolean {
  return trip.stops.some((stop) => stop.kind === 'catalogue' && stop.slug === slug)
}

function cityName(slug: CatalogueSlug): string {
  return placesForCountry('colombia').find((place) => place.id === slug)?.name ?? slug
}
