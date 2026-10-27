import { useLayoutEffect, useState } from 'react'
import { countryAverages } from '../data/price-guides'
import { Converter } from '../components/Converter'
import { CountrySwitch } from '../components/CountrySwitch'
import { FreshnessBanner } from '../components/FreshnessBanner'
import { Wordmark } from '../components/Wordmark'
import { TripCallout } from '../components/TripCallout'
import { TripEditor } from '../components/TripEditor'
import { formatLocal, type LocalCurrency } from '../features/converter/conversion'
import { tripPath, type ColombiaTrip } from '../features/trip/colombia-trip'
import { destinationsForCountry, type Country } from '../features/trip/itinerary'
import { clearStoredTrip, readStoredTrip, writeStoredTrip } from '../features/trip/trip-storage'
import { useRates } from '../hooks/useRates'

function formatRange(low: number, high: number, currency: LocalCurrency): string {
  if (low === high) return formatLocal(low, currency)
  const highText = formatLocal(high, currency)
  const prefix = currency === 'COP' ? 'COP ' : 'S/ '
  return `${formatLocal(low, currency)} to ${highText.replace(prefix, '')}`
}

function currencyCopy(country: Country): string {
  return country === 'colombia'
    ? 'Colombia uses the Colombian peso (COP).'
    : 'Peru uses the Peruvian sol (PEN).'
}

export function CountryPage({ country }: { country: Country }) {
  const destinations = destinationsForCountry(country)
  const rates = useRates()
  const currency = country === 'colombia' ? 'COP' : 'PEN'
  const averages = countryAverages(country)
  const stored = country === 'colombia' ? readStoredTrip() : { state: 'empty' as const }
  const [editor, setEditor] = useState<{ baseline: ColombiaTrip; draft: ColombiaTrip } | null>(null)

  function openEditor(intent: 'start' | 'add' | 'edit') {
    const blank: ColombiaTrip = { v: 1, stops: [] }
    const saved = stored.state === 'ok' ? stored.trip : blank
    if (intent === 'edit') {
      setEditor({ baseline: saved, draft: saved })
      return
    }
    const seeded = intent === 'add' ? saved : blank
    setEditor({ baseline: seeded, draft: seeded })
  }

  function saveTrip(trip: ColombiaTrip) {
    if (trip.stops.length === 0) clearStoredTrip()
    else writeStoredTrip(trip)
    window.location.assign(tripPath(trip))
  }

  useLayoutEffect(() => {
    document.documentElement.dataset.country = country
    const theme = country === 'colombia' ? '#003893' : '#D91023'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme)
  }, [country])

  return (
    <main className="app-shell" data-country={country}>
      <header className="masthead">
        <Wordmark as="h1" />
        <FreshnessBanner status={rates.status} source={rates.source} date={rates.snapshot?.date} />
      </header>

      <CountrySwitch country={country} />

      <Converter key={currency} rates={rates.snapshot} currency={currency} />
      <p className="rate-caveat">
        Cards, ATMs and street exchanges will be worse than this.
      </p>
      {country === 'colombia' ? (
        <TripCallout stored={stored} page="hub" onOpen={openEditor} />
      ) : null}

      <section className="country-hub">
        <p className="hub-currency">{currencyCopy(country)}</p>

        <h2>Typical prices</h2>
        <ol className="guide-list">
          {averages.map((item) => (
            <li key={item.id}>
              <div className="guide-row">
                <span>{item.label}</span>
                <strong>{formatRange(item.low, item.high, currency)}</strong>
              </div>
            </li>
          ))}
        </ol>
        <p className="guide-note">
          Averages across the city guides. Typical ranges, not live.
        </p>

        <h2>Select a city</h2>
        <p className="guide-note">
          A price guide lists typical local prices so you can judge a quote
          before you convert it.
        </p>
        <nav aria-label="City price guides">
          <ul className="city-guides">
            {destinations.map((stop) => (
              <li key={stop.id}>
                <a href={`/${country}/${stop.id}`}>{stop.name}</a>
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
