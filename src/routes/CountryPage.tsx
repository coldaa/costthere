import { useLayoutEffect, useState } from 'react'
import { getGuide } from '../data/price-guides'
import { Converter } from '../components/Converter'
import { CountrySwitch } from '../components/CountrySwitch'
import { DestinationPicker } from '../components/DestinationPicker'
import { FreshnessBanner } from '../components/FreshnessBanner'
import { PriceGuideList } from '../components/PriceGuideList'
import { useRates } from '../hooks/useRates'
import {
  destinationForDate,
  destinationsForCountry,
  todayInTripTz,
  type Country,
  type DestinationId,
} from '../features/trip/itinerary'

function defaultDestination(country: Country, date: string): DestinationId {
  const todayStop = destinationForDate(date)
  if (todayStop.country === country) return todayStop.id

  const stops = destinationsForCountry(country)
  const last = stops[stops.length - 1]
  return date > last.end ? last.id : stops[0].id
}

export function CountryPage({ country }: { country: Country }) {
  const date = todayInTripTz()
  const destinations = destinationsForCountry(country)
  const [destinationId, setDestinationId] = useState<DestinationId>(() => defaultDestination(country, date))
  const rates = useRates()
  const currency = country === 'colombia' ? 'COP' : 'PEN'
  const rate = country === 'colombia' ? rates.snapshot?.cop ?? null : rates.snapshot?.pen ?? null
  const guide = getGuide(destinationId)

  useLayoutEffect(() => {
    document.documentElement.dataset.country = country
    const theme = country === 'colombia' ? '#003893' : '#D91023'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme)
  }, [country])

  useLayoutEffect(() => {
    setDestinationId(defaultDestination(country, todayInTripTz()))
  }, [country])

  return (
    <main className="app-shell" data-country={country}>
      <header className="masthead">
        <h1 className="wordmark">Currency Converter</h1>
        <FreshnessBanner status={rates.status} source={rates.source} date={rates.snapshot?.date} />
      </header>

      <CountrySwitch country={country} />

      <Converter key={currency} rate={rate} currency={currency} />
      <p className="rate-caveat">
        Cards, ATMs and street exchanges will be worse than this.
      </p>

      <DestinationPicker
        destinations={destinations}
        value={destinationId}
        onChange={setDestinationId}
        hrefFor={(id) => `/${country}/${id}`}
      />
      <PriceGuideList guide={guide} currency={currency} />
    </main>
  )
}
