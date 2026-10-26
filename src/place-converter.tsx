import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { Converter } from './components/Converter'
import { DestinationPicker } from './components/DestinationPicker'
import { FreshnessBanner } from './components/FreshnessBanner'
import type { LocalCurrency } from './features/converter/conversion'
import { destinationsForCountry, type Country, type DestinationId } from './features/trip/itinerary'
import { useRates } from './hooks/useRates'

registerSW({ immediate: true })

function currentPlace(): { country: Country; value: DestinationId } | null {
  const country = document.documentElement.dataset.country
  if (country !== 'colombia' && country !== 'peru') return null

  const slug = window.location.pathname.split('/').filter(Boolean)[1]
  const match = destinationsForCountry(country).find((stop) => stop.id === slug)
  return match ? { country, value: match.id } : null
}

function PlaceConverter({ currency }: { currency: LocalCurrency }) {
  const rates = useRates()
  const place = currentPlace()
  const rate = currency === 'COP' ? rates.snapshot?.cop ?? null : rates.snapshot?.pen ?? null

  return (
    <>
      <FreshnessBanner status={rates.status} source={rates.source} date={rates.snapshot?.date} />
      <Converter key={currency} rate={rate} currency={currency} />
      <p className="rate-caveat">Cards, ATMs and street exchanges will be worse than this.</p>
      {place ? (
        <DestinationPicker
          destinations={destinationsForCountry(place.country)}
          value={place.value}
          onChange={() => {}}
          hrefFor={(id) => `/${place.country}/${id}`}
        />
      ) : null}
    </>
  )
}

const mount = document.getElementById('converter-root')
const currency = mount?.dataset.currency
if (mount && (currency === 'COP' || currency === 'PEN')) {
  createRoot(mount).render(
    <StrictMode>
      <PlaceConverter currency={currency} />
    </StrictMode>,
  )
}
