import { useEffect, useLayoutEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Converter } from '../components/Converter'
import { DestinationPicker } from '../components/DestinationPicker'
import { FreshnessBanner } from '../components/FreshnessBanner'
import { PriceGuideList } from '../components/PriceGuideList'
import { TripEditor } from '../components/TripEditor'
import { TripTotal } from '../components/TripTotal'
import { Wordmark } from '../components/Wordmark'
import { TRIP_BENEFITS } from '../components/TripCallout'
import { getGuide } from '../data/price-guides'
import {
  cityForDate,
  encodeTrip,
  formatStopWhen,
  resolveOpening,
  tripPath,
  type Trip,
} from '../features/trip/trip'
import { countries, country, placeBySlug, placesForCountry, type PublishedPlace } from '../data/catalogue'
import { todayOnThisPhone } from '../features/trip/today'
import { clearStoredTrip, readStoredTrip, writeStoredTrip } from '../features/trip/trip-storage'
import { readHomeCurrency, type HomeCurrency } from '../features/converter/home-currency'
import { clearPlaceRangeTranslations, fillPlaceRangeTranslations } from '../features/place/range-translation'
import { useRates } from '../hooks/useRates'

export function TripPage() {
  const rates = useRates()
  const [homeCurrency, setHomeCurrency] = useState<HomeCurrency>(() =>
    readHomeCurrency(window.localStorage, navigator.language),
  )
  const [searchParams, setSearchParams] = useSearchParams()
  const [revision, setRevision] = useState(0)
  const [editor, setEditor] = useState<{ baseline: Trip; draft: Trip } | null>(null)
  const [picked, setPicked] = useState<{ signature: string; id: string } | null>(null)
  const stored = readStoredTrip()
  void revision
  const search = searchParams.toString() ? `?${searchParams.toString()}` : ''
  const opened = resolveOpening(search, stored.state === 'ok' ? stored.trip : null)
  const trip = opened.state === 'ready' ? opened.trip : null
  const today = todayOnThisPhone()
  const todayStop = trip ? cityForDate(trip, today) : null
  const signature = trip ? encodeTrip(trip) : ''
  const catalogue = catalogueStops(trip)
  const selected =
    picked?.signature === signature
      ? picked.id
      : todayStop?.kind === 'catalogue'
        ? todayStop.slug
        : null

  useLayoutEffect(() => {
    const previous = document.title
    document.title = 'Your trip'
    let meta = document.querySelector('meta[name="robots"]')
    const created = !meta
    if (!meta) {
      meta = document.createElement('meta')
      meta.setAttribute('name', 'robots')
      document.head.prepend(meta)
    }
    const previousContent = meta.getAttribute('content')
    meta.setAttribute('content', 'noindex')
    return () => {
      document.title = previous
      if (created) meta?.remove()
      else if (previousContent) meta?.setAttribute('content', previousContent)
    }
  }, [])

  const guide = selected ? placeBySlug(selected) : null
  const guideCountry = guide ? country(guide.country) : null

  useEffect(() => {
    if (!guideCountry || !rates.snapshot) {
      clearPlaceRangeTranslations()
      return
    }
    fillPlaceRangeTranslations(homeCurrency, rates.snapshot, guideCountry)
  }, [homeCurrency, rates.snapshot, guideCountry, selected])

  function save(next: Trip) {
    if (opened.state === 'ready' && opened.kept) {
      if (next.stops.length === 0) clearStoredTrip()
      else writeStoredTrip(next)
    }
    setSearchParams(next.stops.length === 0 ? {} : { stops: encodeTrip(next) }, { replace: true })
    setEditor(null)
    setRevision((value) => value + 1)
  }

  function keep() {
    if (!trip) return
    writeStoredTrip(trip)
    setRevision((value) => value + 1)
  }

  async function send() {
    const url = window.location.href
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // Clipboard can be denied; still try share.
    }
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ url, title: 'Your trip' })
      } catch {
        // The share sheet was dismissed.
      }
    }
  }

  const differentSaved = stored.state === 'ok' && trip !== null && !opened.kept && encodeTrip(stored.trip) !== encodeTrip(trip)

  return (
    <main className="app-shell guide-column">
      <header className="masthead">
        <Wordmark />
        <FreshnessBanner status={rates.status} source={rates.source} date={rates.snapshot?.date} />
      </header>
      <div className="trip-heading">
        <h1>Your trip</h1>
        {trip ? (
          <button
            type="button"
            className="trip-text"
            onClick={() => setEditor({ baseline: trip, draft: trip })}
          >
            Edit trip
          </button>
        ) : null}
      </div>

      {opened.state === 'invalid' ? (
        <>
          <p className="trip-error" role="alert">
            {opened.message}
          </p>
          {stored.state === 'ok' ? (
            <a href={tripPath(stored.trip)}>Open the trip saved on this phone</a>
          ) : null}
        </>
      ) : null}

      {opened.state === 'empty' ? (
        <section className="trip-callout">
          <p>{TRIP_BENEFITS}</p>
          <button
            type="button"
            className="trip-primary"
            onClick={() => setEditor({ baseline: { v: 1, stops: [] }, draft: { v: 1, stops: [] } })}
          >
            Plan a trip
          </button>
          <p>Read a guide</p>
          {countries().map((published) => (
            <div key={published.slug} className="trip-guides">
              <h2 id={`trip-guides-${published.slug}`} className="trip-guides-country">
                {published.name}
              </h2>
              <ul className="city-guides" aria-labelledby={`trip-guides-${published.slug}`}>
                {placesForCountry(published.slug).map((place) => (
                  <li key={place.id}>
                    <a href={`/${published.slug}/${place.id}`}>{place.name}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ) : null}

      {trip ? (
        <>
          <ol className="trip-list">
            {trip.stops.map((stop, index) => (
              <li key={`${formatStopWhen(stop)}-${index}`}>{formatStopWhen(stop)}</li>
            ))}
          </ol>
          {opened.kept === false ? (
            <div className="trip-banner">
              <p>
                {differentSaved
                  ? 'This link is a different trip from the one saved on this phone. Keeping it replaces the saved trip.'
                  : 'This trip is only in this link. Keep it on this phone to come back to it, and to see it on the pages for its places.'}
              </p>
              <button type="button" className="trip-primary" onClick={keep}>
                Keep on this phone
              </button>
            </div>
          ) : null}
          <button type="button" className="trip-text" onClick={() => void send()}>
            Send this trip
          </button>
        </>
      ) : (
        <button type="button" className="trip-text" disabled>
          Send this trip
        </button>
      )}

      {trip && trip.stops.length > 0 ? <TripTotal trip={trip} rates={rates.snapshot} home={homeCurrency} /> : null}

      {guideCountry ? (
        <>
          <Converter
            key={guideCountry.slug}
            rates={rates.snapshot}
            country={guideCountry}
            onHomeCurrencyChange={setHomeCurrency}
          />
          <p className="rate-caveat">Cards, ATMs and street exchanges may have additional fees.</p>
        </>
      ) : null}

      {todayStop?.kind === 'other' ? <p>{`No price guide for ${todayStop.name}.`}</p> : null}
      {catalogue.length > 0 ? (
        <DestinationPicker
          destinations={catalogue}
          value={selected}
          onChange={(id) => setPicked({ signature, id })}
        />
      ) : null}
      {guide && guideCountry ? (
        <PriceGuideList guide={getGuide(guide.id)} country={guideCountry} name={guide.name} />
      ) : null}

      {editor ? (
        <TripEditor baseline={editor.baseline} draft={editor.draft} onSave={save} onCancel={() => setEditor(null)} />
      ) : null}
    </main>
  )
}

function catalogueStops(trip: Trip | null): PublishedPlace[] {
  if (!trip) return []
  return trip.stops.flatMap((stop) => {
    if (stop.kind !== 'catalogue') return []
    const match = placeBySlug(stop.slug)
    return match ? [match] : []
  })
}
