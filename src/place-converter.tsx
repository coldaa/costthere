import { StrictMode, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { Converter } from './components/Converter'
import { DailySpend, type DailySpendTripAction } from './components/DailySpend'
import { DestinationPicker } from './components/DestinationPicker'
import { FreshnessBanner } from './components/FreshnessBanner'
import { TripCallout } from './components/TripCallout'
import { TripEditor } from './components/TripEditor'
import { addCatalogueStop, nightsBetween, tripPath, type ColombiaTrip } from './features/trip/colombia-trip'
import { countries, country, placesForCountry, publishedPlaces, type CatalogueCountry } from './data/catalogue'
import { readHomeCurrency, type HomeCurrency } from './features/converter/home-currency'
import {
  readDailySpend,
  syncSpendToggles,
  toggleLine,
  toggleTarget,
  writeDailySpend,
  type SpendLine,
} from './features/place/daily-spend'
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

  const spend = useDailySpend(place?.value ?? null)
  const placeData = place ? publishedPlaces().find((entry) => entry.slug === place.value) : undefined
  const spendMount = document.getElementById('daily-spend')
  const savedTrip = stored.state === 'ok' ? stored.trip : null
  const stayStops = colombia ? (savedTrip?.stops ?? []).filter((stop) => stop.kind === 'catalogue' && stop.slug === colombia) : []
  const nights = stayStops.reduce((sum, stop) => sum + nightsBetween(stop.start, stop.end), 0)
  const tripAction: DailySpendTripAction | null = !colombia || !placeData
    ? null
    : !savedTrip
      ? { kind: 'button', label: `Start a trip with ${placeData.name}`, onClick: () => openEditor('start') }
      : stayStops.length === 0
        ? { kind: 'button', label: `Add ${placeData.name} to your trip`, onClick: () => openEditor('add') }
        : nights === 0
          ? { kind: 'button', label: `Add your nights in ${placeData.name}`, onClick: () => openEditor('edit') }
          : { kind: 'link', label: 'Open your trip', href: tripPath(savedTrip) }

  return (
    <>
      {spendMount && placeData
        ? createPortal(
            <DailySpend
              placeName={placeData.name}
              items={placeData.items}
              country={country}
              rates={rates.snapshot}
              home={homeCurrency}
              lines={spend.lines}
              onChange={spend.setLines}
              nights={nights}
              trip={tripAction}
            />,
            spendMount,
          )
        : null}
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

function useDailySpend(place: string | null) {
  const [lines, setLines] = useState<SpendLine[]>(() => (place ? readDailySpend(place) : []))
  const [loaded] = useState(lines)

  useEffect(() => {
    const guide = document.querySelector('section.guide')
    if (!place || !guide) return
    guide.classList.add('guide-spend-ready')
    function onClick(event: Event) {
      const button = event.target instanceof Element ? event.target.closest('button.spend-toggle') : null
      if (!(button instanceof HTMLButtonElement)) return
      const { item, band } = toggleTarget(button)
      setLines((current) => toggleLine(current, item, band))
    }
    guide.addEventListener('click', onClick)
    return () => guide.removeEventListener('click', onClick)
  }, [place])

  useEffect(() => {
    if (!place) return
    const guide = document.querySelector('section.guide')
    if (guide) syncSpendToggles(guide, lines)
    if (lines === loaded) return
    try {
      writeDailySpend(place, lines)
    } catch {
      // Private mode or a full store: the day still works for this visit.
    }
  }, [place, lines, loaded])

  return { lines, setLines }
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
      flag={
        placeForPicker.country === 'japan'
          ? 'japan'
          : placeForPicker.country === 'peru'
            ? 'peru'
            : 'colombia'
      }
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
