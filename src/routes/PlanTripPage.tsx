import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { readStoredTrip, writeStoredTrip } from '../features/trip/trip-storage'
import { Wordmark } from '../components/Wordmark'
import { useNoIndex } from '../hooks/useNoIndex'
import { countries, country, placeBySlug, placesForCountry } from '../data/catalogue'
import { DateRange } from '../components/DateRange'
import {
  addOtherStop,
  allocateNights,
  cleanOtherName,
  commitDraft,
  foldName,
  formatDay,
  formatTripSpan,
  MAX_STOPS,
  nightsBetween,
  nightsFromTrip,
  stopName,
  tripFromNights,
  tripPath,
  type NightStop,
  type Trip,
} from '../features/trip/trip'

type Step = 'why' | 'places' | 'dates' | 'nights' | 'ready'

type StepState = { step: Step; depth: number }

const STEP_NUMBER: Partial<Record<Step, number>> = { places: 1, dates: 2, nights: 3 }

const BENEFITS = [
  { title: 'One total for the whole trip', copy: "A day's spending times your nights, in your home currency." },
  { title: 'Spend where it matters', copy: 'See which stops cost more, then go cheap in one to splash out in another.' },
  { title: "Opens on today's stop", copy: 'On the day you land, it opens on that place in its currency, even with no signal.' },
  { title: 'Send it, no sign-up', copy: 'The trip is a link for the people going with you.' },
]

const EXAMPLE = [
  ['Lima', 'Soles · 2 nights'],
  ['Cusco', 'Soles · 5 nights'],
  ['Bogotá', 'Pesos · 3 nights'],
]

export function PlanTripPage() {
  useNoIndex('Plan a trip')
  const location = useLocation()
  const navigate = useNavigate()
  const state = location.state as StepState | null
  const depth = state?.depth ?? 0
  // A reload keeps the step in history but not the answers, so the entry the page loaded on starts again at why.
  const [reloadedKey] = useState(state?.step ? location.key : null)
  const asked: Step = location.key === reloadedKey ? 'why' : (state?.step ?? 'why')
  const [stops, setStops] = useState<NightStop[]>(() => seedStops(location.search))
  const [stored] = useState(() => readStoredTrip())
  const [entryKey] = useState(location.key)
  const [made, setMade] = useState<Trip | null>(null)
  const [error, setError] = useState<string | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const mounted = useRef(false)

  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const span = nightsBetween(start, end)
  const placed = stops.reduce((sum, stop) => sum + stop.nights, 0)
  const remaining = Math.max(0, span - placed)
  const draft = tripFromNights(start, stops)
  const step = reachableStep(asked, { stops: stops.length, span, made: made !== null })

  useEffect(() => {
    if (mounted.current) headingRef.current?.focus()
    mounted.current = true
  }, [step])

  function go(next: Step, replace = false) {
    const nextState: StepState = { step: next, depth: replace ? depth : depth + 1 }
    navigate(`${location.pathname}${location.search}`, { state: nextState, replace })
  }

  function close() {
    // The first entry of a fresh page load has the default key; only a same-site referrer is worth going back to then.
    const cameFromSite =
      entryKey !== 'default' || (document.referrer !== '' && new URL(document.referrer).origin === window.location.origin)
    if (cameFromSite) navigate(-(depth + 1))
    else window.location.assign('/')
  }

  function setRange(nextStart: string, nextEnd: string) {
    setStart(nextStart)
    setEnd(nextEnd)
    if (nextStart && nextEnd) setStops((rows) => allocateNights(rows, nightsBetween(nextStart, nextEnd)))
  }

  function setNights(index: number, nights: number) {
    setStops((rows) =>
      rows.map((row, rowIndex) =>
        rowIndex === index ? { ...row, nights: Math.max(0, Math.min(nights, remaining + row.nights)) } : row,
      ),
    )
  }

  function finish(undated: boolean) {
    const result = commitDraft(
      undated ? tripFromNights('', stops.map((stop) => ({ ...stop, nights: 0 }))) : tripFromNights(start, stops),
    )
    if (!result.ok) {
      setError(result.message)
      if (result.field === 'name' && step !== 'places') go('places')
      return
    }
    setError(null)
    writeStoredTrip(result.trip)
    setMade(result.trip)
    go('ready', true)
  }

  const number = STEP_NUMBER[step]
  const progressId = useId()
  const ready = step === 'ready' && made

  return (
    <main className="app-shell plan-trip">
      <header className="plan-head">
        {number ? (
          <button type="button" className="trip-icon" aria-label="Back" onClick={() => navigate(-1)}>
            <Glyph path="M14.5 6 8 12l6.5 6" />
          </button>
        ) : (
          <Wordmark />
        )}
        {number ? <StepProgress number={number} id={progressId} /> : null}
        {ready ? (
          <p className="plan-kept">Kept on this phone</p>
        ) : (
          <button type="button" className="trip-icon" aria-label="Close" onClick={close}>
            <Glyph path="M7 7l10 10M17 7 7 17" />
          </button>
        )}
      </header>

      {error ? (
        <p className="trip-error" role="alert">
          {error}
        </p>
      ) : null}

      {step === 'why' ? (
        <>
          <h1 className="plan-title" ref={headingRef} tabIndex={-1} aria-describedby={number ? progressId : undefined}>
            Budget the whole trip, stop by stop.
          </h1>
          {stored.state === 'ok' ? (
            <p className="plan-note">
              Making a new trip replaces the one kept on this phone.{' '}
              <a href={tripPath(stored.trip)}>Open the kept trip</a>
            </p>
          ) : null}
          <figure className="plan-document plan-example" aria-label="An example trip">
            <p className="plan-document-head">
              <span>1 Dec to 11 Dec</span>
              <span>10 nights</span>
            </p>
            <ol>
              {EXAMPLE.map(([name, detail]) => (
                <li key={name}>
                  <span className="plan-stop-name">{name}</span>
                  <span className="plan-stop-meta">{detail}</span>
                </li>
              ))}
            </ol>
          </figure>
          <ol className="plan-benefits">
            {BENEFITS.map((benefit, index) => (
              <li key={benefit.title}>
                <span className="plan-benefit-number" aria-hidden="true">
                  {index + 1}
                </span>
                <span>
                  <strong>{benefit.title}</strong>
                  <span>{benefit.copy}</span>
                </span>
              </li>
            ))}
          </ol>
          <button type="button" className="trip-primary" onClick={() => go('places')}>
            Plan my trip
          </button>
          <p className="plan-note plan-footnote">About a minute. Stays on this phone.</p>
        </>
      ) : null}

      {step === 'places' ? (
        <>
          <h1 className="plan-title" ref={headingRef} tabIndex={-1} aria-describedby={number ? progressId : undefined}>
            Where are you going?
          </h1>
          <p className="plan-why">Each place brings its price guide. Drag to set the order you&apos;ll visit.</p>
          {stops.length > 0 ? <StopList stops={stops} onChange={setStops} /> : null}
          {stops.length < MAX_STOPS ? (
            <PlaceSearch taken={stops} onAdd={(stop) => setStops((rows) => [...rows, stop])} />
          ) : (
            <p className="plan-note">{`A trip can have up to ${MAX_STOPS} stops.`}</p>
          )}
          <button type="button" className="trip-primary" disabled={stops.length === 0} onClick={() => go('dates')}>
            Next: dates
          </button>
        </>
      ) : null}

      {step === 'dates' ? (
        <>
          <h1 className="plan-title" ref={headingRef} tabIndex={-1} aria-describedby={number ? progressId : undefined}>
            When are you going?
          </h1>
          <p className="plan-why">With dates, the trip opens on the place you&apos;re in that day.</p>
          <div className="plan-calendar">
            <DateRange start={start} end={end} open onChange={setRange} />
          </div>
          <button type="button" className="trip-primary" disabled={span <= 0} onClick={() => go('nights')}>
            Next: nights
          </button>
          <button type="button" className="trip-text plan-skip" onClick={() => finish(true)}>
            No dates yet
          </button>
        </>
      ) : null}

      {step === 'nights' ? (
        <>
          <h1 className="plan-title" ref={headingRef} tabIndex={-1} aria-describedby={number ? progressId : undefined}>
            How many nights in each?
          </h1>
          <p className="plan-why">Nights turn a day&apos;s spending into your trip total.</p>
          <div className="plan-meter">
            <span className="plan-meter-bar" aria-hidden="true">
              {stops.map((stop) =>
                stop.nights > 0 ? <span key={stopKey(stop)} style={{ flexGrow: stop.nights }} /> : null,
              )}
              {remaining > 0 ? <span className="is-left" style={{ flexGrow: remaining }} /> : null}
            </span>
            <p>
              <strong>{`${placed} of ${span} nights placed`}</strong>
              {remaining > 0 ? <span>{`${remaining} left`}</span> : null}
            </p>
          </div>
          <ol className="plan-nights" aria-label="Nights in each stop">
            {stops.map((stop, index) => {
              const name = stopName(stop)
              const dated = draft.stops[index]
              const where = stop.kind === 'catalogue' ? countryOf(stop.slug) : 'Added by name'
              const when = dated?.start ? `${shortDay(dated.start)} to ${shortDay(dated.end)}` : 'No nights yet'
              return (
                <li key={stopKey(stop)} className="plan-night-row">
                  <span className="plan-stop-text">
                    <span className="plan-stop-name">{name}</span>
                    <span className="plan-stop-meta">{`${where} · ${when}`}</span>
                  </span>
                  <span className="plan-stepper">
                    <button
                      type="button"
                      className="trip-step"
                      aria-label={`Fewer nights in ${name}`}
                      disabled={stop.nights === 0}
                      onClick={() => setNights(index, stop.nights - 1)}
                    >
                      −
                    </button>
                    <span>{`${stop.nights} ${stop.nights === 1 ? 'night' : 'nights'}`}</span>
                    <button
                      type="button"
                      className="trip-step"
                      aria-label={`More nights in ${name}`}
                      disabled={remaining === 0}
                      onClick={() => setNights(index, stop.nights + 1)}
                    >
                      +
                    </button>
                  </span>
                </li>
              )
            })}
          </ol>
          <button type="button" className="trip-text plan-skip" onClick={() => go('places')}>
            Change the order
          </button>
          <button type="button" className="trip-primary" onClick={() => finish(false)}>
            Make my trip
          </button>
          <p className="plan-note">You can leave nights unplaced and change them later.</p>
        </>
      ) : null}

      {ready ? <Ready trip={made} headingRef={headingRef} /> : null}
    </main>
  )
}

function Ready({ trip, headingRef }: { trip: Trip; headingRef: RefObject<HTMLHeadingElement | null> }) {
  const totalId = useId()
  const plan = nightsFromTrip(trip)
  const span = nightsBetween(plan.start, plan.end)
  const placed = plan.stops.reduce((sum, stop) => sum + stop.nights, 0)
  const first = trip.stops.find((stop) => stop.kind === 'catalogue' && nightsBetween(stop.start, stop.end) > 0)
  const firstPlace = first?.kind === 'catalogue' ? placeBySlug(first.slug) : null
  const firstNights = first ? nightsBetween(first.start, first.end) : 0

  async function send() {
    const url = `${window.location.origin}${tripPath(trip)}`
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

  return (
    <>
      <h1 className="plan-title" ref={headingRef} tabIndex={-1}>
        Your trip is ready.
      </h1>
      <section className="plan-document" aria-label="Your trip">
        {span > 0 ? (
          <p className="plan-document-head">
            <span>{formatTripSpan(trip)}</span>
            <span>
              {`${span} ${span === 1 ? 'night' : 'nights'}`}
              {span > placed ? `, ${span - placed} unplaced` : ''}
            </span>
          </p>
        ) : null}
        <ol>
          {trip.stops.map((stop, index) => (
            <li key={`${index}-${stopName(stop)}`}>
              <span className="plan-stop-name">{stopName(stop)}</span>
              <span className="plan-stop-meta">{readyWhen(stop.start, stop.end)}</span>
            </li>
          ))}
        </ol>
      </section>
      <Link className="trip-primary plan-action" to={tripPath(trip)}>
        Open your trip
      </Link>
      <button type="button" className="trip-secondary plan-action" onClick={() => void send()}>
        Send to the people going
      </button>
      {firstPlace ? (
        <a
          className="plan-next"
          href={`/${firstPlace.country}/${firstPlace.id}`}
          aria-labelledby={`${totalId}-title`}
          aria-describedby={`${totalId}-copy`}
        >
          <strong id={`${totalId}-title`}>Next: start your trip total</strong>
          <span id={`${totalId}-copy`}>
            {`Pick a day's spending in ${firstPlace.name}. We multiply it by your ${firstNights} ${firstNights === 1 ? 'night' : 'nights'}.`}
          </span>
        </a>
      ) : null}
    </>
  )
}

/** A day without its year: the trip span above already says the year. */
function shortDay(iso: string): string {
  return formatDay(iso).replace(/ \d{4}$/, '')
}

function readyWhen(start: string, end: string): string {
  const nights = nightsBetween(start, end)
  if (!start || nights === 0) return 'No dates yet'
  return `${shortDay(start)} to ${shortDay(end)} · ${nights} ${nights === 1 ? 'night' : 'nights'}`
}

function Glyph({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="trip-glyph">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function StepProgress({ number, id }: { number: number; id: string }) {
  return (
    <div className="plan-progress">
      <span id={id}>{`Step ${number} of 3`}</span>
      <span className="plan-progress-bar" aria-hidden="true">
        {[1, 2, 3].map((index) => (
          <span key={index} className={index <= number ? 'is-done' : undefined} />
        ))}
      </span>
    </div>
  )
}

function StopList({ stops, onChange }: { stops: NightStop[]; onChange: (stops: NightStop[]) => void }) {
  const [menu, setMenu] = useState<number | null>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const drag = useRef<{ index: number; moved: boolean; pointer: number } | null>(null)

  function move(index: number, to: number) {
    if (to < 0 || to >= stops.length || to === index) return
    const next = [...stops]
    const [row] = next.splice(index, 1)
    next.splice(to, 0, row)
    onChange(next)
  }

  function rowIndexAt(y: number): number {
    const rows = [...(listRef.current?.children ?? [])]
    const index = rows.findIndex((row) => {
      const box = row.getBoundingClientRect()
      return y < box.top + box.height / 2
    })
    return index === -1 ? rows.length - 1 : index
  }

  return (
    <ol className="plan-stops" ref={listRef} aria-label="Stops, in the order you'll visit">
      {stops.map((stop, index) => {
        const name = stopName(stop)
        return (
          <li key={stopKey(stop)} className="plan-stop">
            <span className={stop.kind === 'catalogue' ? 'plan-stop-dot' : 'plan-stop-dot is-other'} aria-hidden="true" />
            <span className="plan-stop-text">
              <span className="plan-stop-name">{name}</span>
              <span className="plan-stop-meta">
                <span>{stop.kind === 'catalogue' ? countryOf(stop.slug) : 'Added by name'}</span>
                <span className={stop.kind === 'catalogue' ? 'plan-tag' : 'plan-tag is-off'}>
                  {stop.kind === 'catalogue' ? 'Price guide' : 'No price guide'}
                </span>
              </span>
            </span>
            <button
              type="button"
              className="plan-handle"
              aria-label={`Move or remove ${name}`}
              aria-expanded={menu === index}
              onPointerDown={(event) => {
                drag.current = { index, moved: false, pointer: event.pointerId }
                event.currentTarget.setPointerCapture?.(event.pointerId)
              }}
              onPointerMove={(event) => {
                const active = drag.current
                if (!active || active.pointer !== event.pointerId) return
                const to = rowIndexAt(event.clientY)
                if (to !== active.index) {
                  move(active.index, to)
                  drag.current = { ...active, index: to, moved: true }
                  setMenu(null)
                }
              }}
              onPointerUp={() => {
                window.setTimeout(() => {
                  drag.current = null
                })
              }}
              onClick={() => {
                if (drag.current?.moved) return
                setMenu((open) => (open === index ? null : index))
              }}
            >
              <HandleGlyph />
            </button>
            {menu === index ? (
              <div className="plan-stop-actions">
                <button type="button" disabled={index === 0} onClick={() => { move(index, index - 1); setMenu(index - 1) }}>
                  {`Move ${name} up`}
                </button>
                <button
                  type="button"
                  disabled={index === stops.length - 1}
                  onClick={() => { move(index, index + 1); setMenu(index + 1) }}
                >
                  {`Move ${name} down`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange(stops.filter((_, row) => row !== index))
                    setMenu(null)
                  }}
                >
                  {`Remove ${name}`}
                </button>
              </div>
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}

function HandleGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="trip-glyph">
      <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

function PlaceSearch({ taken, onAdd }: { taken: NightStop[]; onAdd: (stop: NightStop) => void }) {
  const [query, setQuery] = useState('')
  const folded = foldName(query)
  const asOther = folded ? addOtherStop(tripFromNights('', taken), query) : null
  const used = new Set(taken.flatMap((stop) => (stop.kind === 'catalogue' ? [stop.slug] : [])))
  const groups = folded
    ? countries()
        .map((published) => ({
          country: published,
          places: placesForCountry(published.slug).filter(
            (place) => !used.has(place.id) && foldName(place.name).includes(folded),
          ),
        }))
        .filter((group) => group.places.length > 0)
    : []
  const lastCatalogue = [...taken].reverse().find((stop) => stop.kind === 'catalogue')
  const nearby = (lastCatalogue && placeBySlug(lastCatalogue.slug)?.country) || countries()[0]?.slug || ''
  const suggestions = placesForCountry(nearby)
    .filter((place) => !used.has(place.id))
    .slice(0, 3)

  return (
    <div className="plan-search">
      <input
        type="search"
        className="plan-search-input"
        aria-label="Add a place"
        placeholder="Add a place, any country"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {groups.length > 0 || asOther?.ok ? (
        <ul className="plan-results" role="listbox" aria-label="Places">
          {groups.map(({ country: published, places }) => (
            <li key={published.slug} role="group" aria-label={published.name} className="plan-result-group">
              <span className="plan-result-country" aria-hidden="true">
                {published.name}
              </span>
              <ul>
                {places.map((place) => (
                  <li key={place.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={false}
                      aria-label={`${place.name}, ${published.name}`}
                      onClick={() => {
                        onAdd({ kind: 'catalogue', slug: place.id, nights: 0 })
                        setQuery('')
                      }}
                    >
                      {place.name}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
          {asOther?.ok ? (
            <li>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => {
                  const added = asOther.trip.stops.at(-1)
                  if (added?.kind === 'other') onAdd({ kind: 'other', name: added.name, nights: 0 })
                  setQuery('')
                }}
              >
                {`Add ${cleanOtherName(query)} by name`}
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
      {suggestions.length > 0 ? (
        <div className="plan-suggestions" role="group" aria-label="Suggested places">
          {suggestions.map((place) => (
            <button
              key={place.id}
              type="button"
              className="plan-chip"
              onClick={() => onAdd({ kind: 'catalogue', slug: place.id, nights: 0 })}
            >
              {`+ ${place.name}`}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** A step whose earlier answers are missing, or any step once the trip is made, (after going back through history past a reload) shows the step that asks for them. */
function reachableStep(asked: Step, have: { stops: number; span: number; made: boolean }): Step {
  // Once the trip is made, going back shows it rather than asking again.
  if (have.made) return 'ready'
  if (asked === 'ready') return 'why'
  if ((asked === 'dates' || asked === 'nights') && have.stops === 0) return 'places'
  if (asked === 'nights' && have.span <= 0) return 'dates'
  return asked
}

function seedStops(search: string): NightStop[] {
  const slug = new URLSearchParams(search).get('start')
  return slug && placeBySlug(slug) ? [{ kind: 'catalogue', slug, nights: 0 }] : []
}

function stopKey(stop: NightStop): string {
  return stop.kind === 'catalogue' ? stop.slug : `o.${foldName(stop.name)}`
}

function countryOf(slug: string): string {
  const place = placeBySlug(slug)
  return (place && country(place.country)?.name) ?? ''
}
