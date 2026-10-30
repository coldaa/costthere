import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { Converter } from './components/Converter'
import { DestinationPicker } from './components/DestinationPicker'
import { FreshnessBanner } from './components/FreshnessBanner'
import { TripCallout } from './components/TripCallout'
import { TripEditor } from './components/TripEditor'
import { addCatalogueStop, tripPath, type ColombiaTrip } from './features/trip/colombia-trip'
import { countries, country, placesForCountry, type CatalogueCountry } from './data/catalogue'
import { readHomeCurrency, type HomeCurrency } from './features/converter/home-currency'
import { clearPlaceRangeTranslations, fillPlaceRangeTranslations } from './features/place/range-translation'
import { clearStoredTrip, readStoredTrip, writeStoredTrip } from './features/trip/trip-storage'
import { mountHomeMenu } from './home-city'
import { useRates } from './hooks/useRates'

registerSW({ immediate: true })
mountHomeMenu()

function currentPlace(): { country: string; value: string } | null {
  const slug = document.documentElement.dataset.country
  if (!slug || !countries().some((item) => item.slug === slug)) return null

  const placeSlug = document.getElementById('converter-root')?.dataset.place
  const match = placesForCountry(slug).find((place) => place.id === placeSlug)
  return match ? { country: slug, value: match.id } : null
}

function PlaceConverter({ country }: { country: CatalogueCountry }) {
  const rates = useRates()
  const place = currentPlace()
  const [homeCurrency, setHomeCurrency] = useState<HomeCurrency>(() =>
    readHomeCurrency(window.localStorage, navigator.language),
  )

  useEffect(() => {
    if (!place) return
    if (!rates.snapshot) {
      clearPlaceRangeTranslations()
      return
    }
    fillPlaceRangeTranslations(homeCurrency, rates.snapshot, country)
  }, [country, homeCurrency, place, rates.snapshot])
  const colombia = place?.country === 'colombia' ? place.value : null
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
      <Converter
        key={country.slug}
        variant="place"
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
      {place ? <TripCallout stored={stored} page={place.value} onOpen={openEditor} /> : null}
      {editor ? (
        <TripEditor baseline={editor.baseline} draft={editor.draft} onSave={saveTrip} onCancel={() => setEditor(null)} />
      ) : null}
    </>
  )
}

const mount = document.getElementById('converter-root')
const pickerMount = document.getElementById('place-picker')
const published = country(document.documentElement.dataset.country ?? '')
const placeForPicker = currentPlace()
if (pickerMount && placeForPicker) {
  createRoot(pickerMount).render(
    <DestinationPicker
      destinations={placesForCountry(placeForPicker.country)}
      value={placeForPicker.value}
      onChange={() => {}}
      hrefFor={(id) => `/${placeForPicker.country}/${id}`}
      label="Prices in"
      flag={placeForPicker.country === 'peru' ? 'peru' : 'colombia'}
    />,
  )
}
if (mount && published) {
  createRoot(mount).render(
    <StrictMode>
      <PlaceConverter country={published} />
    </StrictMode>,
  )
}
