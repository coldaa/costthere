import { useState } from 'react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { Converter } from './components/Converter'
import { DestinationPicker } from './components/DestinationPicker'
import { FreshnessBanner } from './components/FreshnessBanner'
import { TripCallout } from './components/TripCallout'
import { TripEditor } from './components/TripEditor'
import type { LocalCurrency } from './features/converter/conversion'
import { addCatalogueStop, tripPath, type CatalogueSlug, type ColombiaTrip } from './features/trip/colombia-trip'
import { destinationsForCountry, type Country, type DestinationId } from './features/trip/itinerary'
import { clearStoredTrip, readStoredTrip, writeStoredTrip } from './features/trip/trip-storage'
import { useRates } from './hooks/useRates'

registerSW({ immediate: true })

function currentPlace(): { country: Country; value: DestinationId } | null {
  const country = document.documentElement.dataset.country
  if (country !== 'colombia' && country !== 'peru') return null

  const slug = document.getElementById('converter-root')?.dataset.place
  const match = destinationsForCountry(country).find((stop) => stop.id === slug)
  return match ? { country, value: match.id } : null
}

function PlaceConverter({ currency }: { currency: LocalCurrency }) {
  const rates = useRates()
  const place = currentPlace()
  const colombia = place?.country === 'colombia' ? (place.value as CatalogueSlug) : null
  const stored = readStoredTrip()
  const [editor, setEditor] = useState<{ baseline: ColombiaTrip; draft: ColombiaTrip } | null>(null)

  function openEditor(intent: 'start' | 'add' | 'edit') {
    const blank: ColombiaTrip = { v: 1, stops: [] }
    const saved = stored.state === 'ok' ? stored.trip : blank
    if (!colombia || intent === 'edit') {
      setEditor({ baseline: saved, draft: saved })
      return
    }
    const base = intent === 'add' ? saved : blank
    const added = addCatalogueStop(base, colombia)
    setEditor({ baseline: base, draft: added.ok ? added.trip : base })
  }

  function saveTrip(trip: ColombiaTrip) {
    if (trip.stops.length === 0) clearStoredTrip()
    else writeStoredTrip(trip)
    window.location.assign(tripPath(trip))
  }

  return (
    <>
      <FreshnessBanner status={rates.status} source={rates.source} date={rates.snapshot?.date} />
      <Converter key={currency} rates={rates.snapshot} currency={currency} />
      <p className="rate-caveat">Cards, ATMs and street exchanges may have additional fees.</p>
      {colombia ? <TripCallout stored={stored} page={colombia} onOpen={openEditor} /> : null}
      {place ? (
        <DestinationPicker
          destinations={destinationsForCountry(place.country)}
          value={place.value}
          onChange={() => {}}
          hrefFor={(id) => `/${place.country}/${id}`}
        />
      ) : null}
      {editor ? (
        <TripEditor baseline={editor.baseline} draft={editor.draft} onSave={saveTrip} onCancel={() => setEditor(null)} />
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
