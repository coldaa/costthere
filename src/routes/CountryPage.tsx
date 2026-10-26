import { useLayoutEffect } from 'react'
import { countryAverages } from '../data/price-guides'
import { Converter } from '../components/Converter'
import { CountrySwitch } from '../components/CountrySwitch'
import { FreshnessBanner } from '../components/FreshnessBanner'
import { formatLocal, type LocalCurrency } from '../features/converter/conversion'
import { destinationsForCountry, type Country } from '../features/trip/itinerary'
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
  const rate = country === 'colombia' ? rates.snapshot?.cop ?? null : rates.snapshot?.pen ?? null
  const averages = countryAverages(country)

  useLayoutEffect(() => {
    document.documentElement.dataset.country = country
    const theme = country === 'colombia' ? '#003893' : '#D91023'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme)
  }, [country])

  return (
    <main className="app-shell" data-country={country}>
      <header className="masthead">
        <h1 className="wordmark">CostThere</h1>
        <FreshnessBanner status={rates.status} source={rates.source} date={rates.snapshot?.date} />
      </header>

      <CountrySwitch country={country} />

      <Converter key={currency} rate={rate} currency={currency} />
      <p className="rate-caveat">
        Cards, ATMs and street exchanges will be worse than this.
      </p>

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
          without converting it back to pounds first.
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
    </main>
  )
}
