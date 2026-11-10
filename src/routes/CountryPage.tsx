import { useLayoutEffect, useState } from 'react'
import { countryAverages } from '../data/price-guides'
import { Converter } from '../components/Converter'
import { OfferList } from '../components/OfferCard'
import { FreshnessBanner } from '../components/FreshnessBanner'
import { SiteMenu } from '../components/SiteMenu'
import { Wordmark } from '../components/Wordmark'
import { TripCallout } from '../components/TripCallout'
import { TripEditor } from '../components/TripEditor'
import { formatLocal } from '../features/converter/conversion'
import { planTripPath, tripPath, type Trip } from '../features/trip/trip'
import { placeBySlug, placesForCountry, type CatalogueCountry } from '../data/catalogue'
import { clearStoredTrip, readStoredTrip, writeStoredTrip } from '../features/trip/trip-storage'
import { useRates } from '../hooks/useRates'
import { readHomeCurrency, type HomeCurrency } from '../features/converter/home-currency'

export function CountryPage({ country }: { country: CatalogueCountry }) {
  const destinations = placesForCountry(country.slug)
  const rates = useRates()
  const [homeCurrency, setHomeCurrency] = useState<HomeCurrency>(() =>
    readHomeCurrency(window.localStorage, navigator.language),
  )
  const averages = countryAverages(country.slug)
  const stored = readStoredTrip()
  const showCallout = stored.state !== 'ok' || visits(stored.trip, country.slug)
  const [editor, setEditor] = useState<{ baseline: Trip; draft: Trip } | null>(null)

  function openEditor(intent: 'start' | 'add' | 'edit') {
    const blank: Trip = { v: 1, stops: [] }
    const saved = stored.state === 'ok' ? stored.trip : blank
    if (intent === 'start') {
      window.location.assign(planTripPath())
      return
    }
    setEditor({ baseline: saved, draft: saved })
  }

  function saveTrip(trip: Trip) {
    if (trip.stops.length === 0) clearStoredTrip()
    else writeStoredTrip(trip)
    window.location.assign(tripPath(trip))
  }

  useLayoutEffect(() => {
    document.documentElement.dataset.country = country.slug
    const theme =
      country.slug === 'colombia' ? '#003893' : country.slug === 'japan' ? '#BC002D' : '#D91023'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme)
  }, [country.slug])

  return (
    <main className="app-shell" data-country={country.slug}>
      <header className="masthead home-masthead">
        <Wordmark />
        <SiteMenu />
      </header>

      <h1 className="place-title">{`Prices in ${country.name}`}</h1>
      <p className="guide-note">
        {`${country.name} uses the ${country.currencyName} (${country.currency}). Each city has a price guide of typical local prices so you can judge a quote, and a converter to see specific prices in your home currency.`}
      </p>

      <h2>Currency converter</h2>
      <Converter
        key={country.slug}
        rates={rates.snapshot}
        country={country}
        onHomeCurrencyChange={setHomeCurrency}
        footer={
          <div className="converter-notes">
            <FreshnessBanner status={rates.status} source={rates.source} date={rates.snapshot?.date} />
            <p className="rate-caveat">Cards, ATMs and street exchanges may have additional fees.</p>
          </div>
        }
      />
      {showCallout ? <TripCallout stored={stored} page="hub" onOpen={openEditor} /> : null}

      <section className="country-hub">
        <h2>Select a city</h2>
        <nav aria-label="City price guides">
          <ul className="city-guides">
            {destinations.map((stop) => (
              <li key={stop.id}>
                <a href={`/${country.slug}/${stop.id}`}>{stop.name}</a>
              </li>
            ))}
          </ul>
        </nav>

        <h2>Average prices</h2>
        <ol className="guide-list">
          {averages.map((item) => (
            <li key={item.id}>
              <div className="guide-row">
                <span>{item.label}</span>
                <strong>{formatLocal(item.amount, country)}</strong>
              </div>
            </li>
          ))}
        </ol>
        <OfferList countries={[country]} link="countryLink" rates={rates.snapshot} home={homeCurrency} />
        <p className="guide-note">
          Averages across the city guides. Typical ranges, not live.
        </p>
      </section>
      {editor ? (
        <TripEditor baseline={editor.baseline} draft={editor.draft} onSave={saveTrip} onCancel={() => setEditor(null)} />
      ) : null}
    </main>
  )
}

function visits(trip: Trip, countrySlug: string): boolean {
  return trip.stops.some((stop) => stop.kind === 'catalogue' && placeBySlug(stop.slug)?.country === countrySlug)
}
