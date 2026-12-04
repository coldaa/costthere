import { useLayoutEffect, useMemo, useState } from 'react'
import { countryHubSections } from '../../scripts/country-hub.mjs'
import { siteExpenseIndex } from '../../scripts/price-index.mjs'
import { Converter } from '../components/Converter'
import { OfferList } from '../components/OfferCard'
import { FreshnessBanner } from '../components/FreshnessBanner'
import { SiteMenu } from '../components/SiteMenu'
import { Wordmark } from '../components/Wordmark'
import { TripCallout } from '../components/TripCallout'
import { TripEditor } from '../components/TripEditor'
import { planTripPath, tripPath, type Trip } from '../features/trip/trip'
import { countries, placeBySlug, placesForCountry, publishedPlaces, type CatalogueCountry } from '../data/catalogue'
import { FALLBACK_RATES } from '../features/rates/fallback-rates'
import { newestUsdRates, readBuildUsdRates, snapshotUsdRates, type UsdRates } from '../features/rates/usd-rates'
import { clearStoredTrip, readStoredTrip, writeStoredTrip } from '../features/trip/trip-storage'
import { useRates } from '../hooks/useRates'
import { readHomeCurrency, type HomeCurrency } from '../features/converter/home-currency'

// The priced sections are the same HTML the build writes into the static hub
// (scripts/country-hub.mjs). Their dollars use the newest rate the page has:
// the day's rate once it loads, or the rate the page was built with until then.
const HUB_PLACES = publishedPlaces().map((place) => ({ ...place, countrySlug: place.country }))

function hubSections(country: CatalogueCountry, usdRates: UsdRates) {
  const ranking = siteExpenseIndex({ countries: countries(), places: HUB_PLACES }, usdRates.rates)
  return countryHubSections(
    country,
    HUB_PLACES.filter((place) => place.countrySlug === country.slug),
    { ranking, rates: usdRates.rates, rateDate: usdRates.date },
  )
}

function Section({ html }: { html: string }) {
  return html ? <div dangerouslySetInnerHTML={{ __html: html }} /> : null
}

export function CountryPage({ country }: { country: CatalogueCountry }) {
  const destinations = placesForCountry(country.slug)
  const rates = useRates()
  const [homeCurrency, setHomeCurrency] = useState<HomeCurrency>(() =>
    readHomeCurrency(window.localStorage, navigator.language),
  )
  const [buildRates] = useState(() => readBuildUsdRates())
  const usdRates = useMemo(
    () => newestUsdRates(snapshotUsdRates(rates.snapshot ?? FALLBACK_RATES), buildRates),
    [rates.snapshot, buildRates],
  )
  const sections = useMemo(() => hubSections(country, usdRates), [country, usdRates])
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
      <Section html={sections.answer} />
      <p className="guide-note">
        {`${country.name} uses the ${country.currencyName} (${country.currency}). Each city has a price guide of typical local prices so you can judge a quote, and a converter to see specific prices in your home currency.`}
      </p>

      <Section html={sections.prices} />
      <OfferList countries={[country]} link="countryLink" rates={rates.snapshot} home={homeCurrency} />
      <Section html={sections.comparison} />
      <Section html={sections.skiResorts} />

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
