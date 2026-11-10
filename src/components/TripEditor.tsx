import { useEffect, useId, useRef, useState } from 'react'
import {
  commitDraft,
  encodeTrip,
  formatDay,
  formatDayName,
  nightsBetween,
  nightsFromTrip,
  stopName,
  tripFromNights,
  type CatalogueSlug,
  type Trip,
  type NightStop,
} from '../features/trip/trip'
import { country, placeBySlug, placesForCountry } from '../data/catalogue'
import { todayOnThisPhone } from '../features/trip/today'

type TripEditorProps = {
  baseline: Trip
  draft: Trip
  onSave: (trip: Trip) => void
  onCancel: () => void
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

export function TripEditor({ baseline, draft, onSave, onCancel }: TripEditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const soonId = useId()
  const plan = nightsFromTrip(draft)
  const [start, setStart] = useState(plan.start)
  const [end, setEnd] = useState(plan.end)
  const [stops, setStops] = useState<NightStop[]>(plan.stops)
  const [error, setError] = useState<{ message: string } | null>(null)
  const [soon, setSoon] = useState(false)
  const [datesOpen, setDatesOpen] = useState(!plan.start)
  const nameRef = useRef<HTMLInputElement | null>(null)
  const stopCount = stops.length

  useEffect(() => {
    const last = stops[stopCount - 1]
    if (last?.kind === 'other' && last.name === '') nameRef.current?.focus()
  }, [stopCount, stops])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    try {
      if (!dialog.open) dialog.showModal()
    } catch {
      dialog.setAttribute('open', '')
    }
    if (!dialog.open) dialog.setAttribute('open', '')
    return () => {
      if (dialog.open && typeof dialog.close === 'function') dialog.close()
    }
  }, [])

  const current = tripFromNights(start, stops)
  const unchanged = encodeTrip(baseline) === encodeTrip(current)
  const span = nightsBetween(start, end)
  const planned = stops.reduce((sum, stop) => sum + stop.nights, 0)
  const remaining = Math.max(0, span - planned)

  function save() {
    const result = commitDraft(current)
    if (!result.ok) {
      setError(result)
      if (result.field === 'name') nameRef.current?.focus()
      return
    }
    onSave(result.trip)
  }

  function setRange(nextStart: string, nextEnd: string) {
    setStart(nextStart)
    setEnd(nextEnd)
    if (nextStart && nextEnd) {
      setStops((rows) => allocate(rows, nightsBetween(nextStart, nextEnd)))
      setDatesOpen(false)
    }
    setError(null)
  }

  function setNights(index: number, nights: number) {
    setStops((rows) => {
      const max = span > 0 ? remaining + rows[index].nights : 30
      const next = Math.max(0, Math.min(nights, max))
      return rows.map((row, rowIndex) => (rowIndex === index ? { ...row, nights: next } : row))
    })
    setError(null)
  }

  return (
    <dialog
      ref={dialogRef}
      className="trip-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onCancel()
      }}
    >
      <div className="trip-dialog-head">
        <h2 id={titleId}>Colombia trip</h2>
        <button type="button" className="trip-close" aria-label="Close" onClick={onCancel}>
          <Icon name="close" />
        </button>
      </div>

      <div className="trip-range">
        <DateRange
          start={start}
          end={end}
          open={datesOpen}
          onToggle={() => setDatesOpen((current) => !current)}
          onChange={setRange}
        />
        {start && end ? (
          <p className="trip-planned">
            {planned} of {span} nights planned
          </p>
        ) : null}
      </div>

      <section className="trip-country">
        <ol className="trip-stops">
          {stops.map((stop, index) => {
            const dated = current.stops[index]
            const label = stop.kind === 'other' ? stop.name || 'Other' : stopName(stop)
            const when = dated?.start ? `${formatDay(dated.start)} to ${formatDay(dated.end)}` : 'Dates follow the nights'
            return (
              <li className="trip-stop" key={index}>
                {stop.kind === 'catalogue' ? (
                  <div className="trip-stop-place">
                    <p className="trip-stop-name">{label}</p>
                    <p className="trip-stop-country">{countryName(stop.slug)}</p>
                  </div>
                ) : (
                  <label className="trip-field">
                    <span className="field-label">Place name</span>
                    <input
                      className="trip-name"
                      ref={index === stops.length - 1 ? nameRef : undefined}
                      value={stop.name}
                      aria-label="Place name"
                      onChange={(event) =>
                        setStops((rows) =>
                          rows.map((row, rowIndex) => (rowIndex === index && row.kind === 'other' ? { ...row, name: event.target.value } : row)),
                        )
                      }
                    />
                  </label>
                )}
                <p className="trip-stop-when">{when}</p>
                <div className="trip-nights">
                  <button
                    type="button"
                    className="trip-step"
                    aria-label={`Fewer nights in ${label}`}
                    disabled={stop.nights === 0}
                    onClick={() => setNights(index, stop.nights - 1)}
                  >
                    −
                  </button>
                  <span>{stop.nights} {stop.nights === 1 ? 'night' : 'nights'}</span>
                  <button
                    type="button"
                    className="trip-step"
                    aria-label={`More nights in ${label}`}
                    disabled={span > 0 && remaining === 0}
                    onClick={() => setNights(index, stop.nights + 1)}
                  >
                    +
                  </button>
                </div>
                <div className="trip-row-actions">
                  <button
                    type="button"
                    className="trip-icon"
                    aria-label={`Move ${label} up`}
                    disabled={stops.length < 2 || index === 0}
                    onClick={() => setStops((rows) => swap(rows, index, -1))}
                  >
                    <Icon name="up" />
                  </button>
                  <button
                    type="button"
                    className="trip-icon"
                    aria-label={`Move ${label} down`}
                    disabled={stops.length < 2 || index === stops.length - 1}
                    onClick={() => setStops((rows) => swap(rows, index, 1))}
                  >
                    <Icon name="down" />
                  </button>
                  <button
                    type="button"
                    className="trip-icon"
                    aria-label={`Remove ${label}`}
                    disabled={stops.length < 2}
                    onClick={() => setStops((rows) => rows.filter((_, rowIndex) => rowIndex !== index))}
                  >
                    <Icon name="bin" />
                  </button>
                </div>
              </li>
            )
          })}
        </ol>
        <AddCity
          stops={stops}
          onAdd={(stop) => {
            setStops((rows) => {
              const next = [...rows, stop]
              if (span > 0 && next.every((row) => row.nights === 0)) {
                return next.map((row, index) => (index === 0 ? { ...row, nights: span } : row))
              }
              return next
            })
            setError(null)
          }}
        />
      </section>
      <button
        type="button"
        className={soon ? 'trip-add-country is-soon' : 'trip-add-country'}
        aria-disabled="true"
        aria-label="Add a country, coming soon"
        aria-describedby={soonId}
        onMouseEnter={() => setSoon(true)}
        onMouseLeave={() => setSoon(false)}
        onFocus={() => setSoon(true)}
        onBlur={() => setSoon(false)}
        onClick={() => setSoon(true)}
      >
        Add a country
        <Icon name="plus" />
        <span id={soonId} className="trip-add-country-soon">
          Multi-country trips coming soon
        </span>
      </button>
      {error ? (
        <p className="trip-error" role="alert">
          {error.message}
        </p>
      ) : null}
      <div className="trip-actions">
        <button type="button" className="trip-primary" disabled={unchanged} onClick={save}>
          Save trip
        </button>
      </div>
    </dialog>
  )
}

function DateRange({
  start,
  end,
  open,
  onToggle,
  onChange,
}: {
  start: string
  end: string
  open: boolean
  onToggle: () => void
  onChange: (start: string, end: string) => void
}) {
  const today = todayOnThisPhone()
  const seed = start || today
  const [visible, setVisible] = useState(seed.slice(0, 7))
  const [picking, setPicking] = useState<'start' | 'end'>(start && !end ? 'end' : 'start')
  const [hover, setHover] = useState<string | null>(null)
  const preview = rangePreview(start, end, hover, picking)
  const from = preview?.from ?? start
  const to = preview?.to ?? end
  const nights = nightsBetween(from, to)
  const year = Number(visible.slice(0, 4))
  const month = Number(visible.slice(5, 7))
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const lead = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7

  function choose(iso: string) {
    if (iso < today) return
    setHover(null)
    if (picking === 'start' || !start || (start && end)) {
      onChange(iso, '')
      setPicking('end')
      return
    }
    if (iso < start) onChange(iso, start)
    else onChange(start, iso)
    setPicking('start')
  }

  function showMonth(offset: number) {
    setHover(null)
    setVisible(shiftMonth(visible, offset))
  }

  function previewDay(iso: string) {
    if (iso < today || picking !== 'end' || !start || end) return
    setHover(iso)
  }

  return (
    <>
      <button
        type="button"
        className="trip-date-summary"
        aria-expanded={open}
        aria-label={summaryName(from, to, nights)}
        onClick={() => {
          setHover(null)
          onToggle()
        }}
      >
        <RangeLabel from={from} to={to} />
        {from ? (
          <span className={to ? 'trip-date-nights' : 'trip-date-nights is-reserved'} aria-hidden={to ? undefined : true}>
            {to ? `${nights} ${nights === 1 ? 'night' : 'nights'}` : '0 nights'}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          className="trip-calendar"
          role="grid"
          aria-label="Choose trip start, then trip finish"
          onMouseLeave={() => setHover(null)}
        >
          <div className="trip-calendar-nav">
            <button
              type="button"
              aria-label="Previous month"
              disabled={visible <= today.slice(0, 7)}
              onClick={() => showMonth(-1)}
            >
              ‹
            </button>
            <span>{monthName(year, month)}</span>
            <button type="button" aria-label="Next month" onClick={() => showMonth(1)}>
              ›
            </button>
          </div>
          {WEEKDAYS.map((day) => (
            <span key={day} className="trip-weekday">
              {day}
            </span>
          ))}
          {Array.from({ length: lead }, (_, index) => (
            <span key={`pad-${index}`} />
          ))}
          {Array.from({ length: days }, (_, index) => {
            const iso = `${visible}-${String(index + 1).padStart(2, '0')}`
            const past = iso < today
            return (
              <button
                key={iso}
                type="button"
                className={dayClass(iso, from, to)}
                aria-label={formatDayName(iso)}
                aria-pressed={iso === start || iso === end}
                disabled={past}
                onMouseEnter={() => previewDay(iso)}
                onFocus={() => previewDay(iso)}
                onBlur={() => setHover(null)}
                onClick={() => choose(iso)}
              >
                <span>{index + 1}</span>
              </button>
            )
          })}
        </div>
      ) : null}
    </>
  )
}

function RangeLabel({ from, to }: { from: string; to: string }) {
  if (!from) return <span className="trip-date-summary-label">Select start</span>
  if (!to) {
    return (
      <span className="trip-date-summary-label">
        {formatDay(from)}
        <span className="trip-date-pending"> → Select end</span>
      </span>
    )
  }
  return <span className="trip-date-summary-label">{formatRange(from, to)}</span>
}

function summaryName(from: string, to: string, nights: number): string {
  if (!from) return 'Select start'
  if (!to) return `${formatDay(from)} → Select end`
  const count = `${nights} ${nights === 1 ? 'night' : 'nights'}`
  return `${formatRange(from, to)}, ${count}`
}

function formatRange(from: string, to: string): string {
  if (from.slice(0, 4) === to.slice(0, 4)) {
    return `${formatDay(from).replace(/ \d{4}$/, '')} → ${formatDay(to)}`
  }
  return `${formatDay(from)} → ${formatDay(to)}`
}

function rangePreview(
  start: string,
  end: string,
  hover: string | null,
  picking: 'start' | 'end',
): { from: string; to: string } | null {
  if (picking !== 'end' || !start || end || !hover || hover === start) return null
  if (hover < start) return { from: hover, to: start }
  return { from: start, to: hover }
}

function dayClass(iso: string, from: string, to: string): string {
  const ranged = Boolean(from && to && from !== to)
  const names = ['trip-day']
  if (from && iso === from) names.push('is-start')
  if (ranged && iso === to) names.push('is-end')
  if (ranged && iso > from && iso < to) names.push('is-between')
  if (ranged && iso === from) names.push('has-range')
  return names.join(' ')
}

function AddCity({ stops, onAdd }: { stops: NightStop[]; onAdd: (stop: NightStop) => void }) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const taken = new Set<string>(stops.flatMap((stop) => (stop.kind === 'catalogue' ? [stop.slug] : [])))
  const options = placesForCountry('colombia').filter((place) => !taken.has(place.id))

  return (
    <div className="trip-field trip-add-city">
      <button
        type="button"
        className="trip-trigger"
        aria-label="Add a city"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="field-label">City</span>
        Add a city
      </button>
      {open ? (
        <ul className="trip-menu" id={listId} role="listbox" aria-label="Add a city">
          {options.map((stop) => (
            <li key={stop.id}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => {
                  onAdd({ kind: 'catalogue', slug: stop.id as CatalogueSlug, nights: 0 })
                  setOpen(false)
                }}
              >
                {stop.name}
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => {
                onAdd({ kind: 'other', name: '', nights: 0 })
                setOpen(false)
              }}
            >
              Other
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  )
}

function countryName(slug: string): string {
  const place = placeBySlug(slug)
  return (place && country(place.country)?.name) ?? ''
}

function allocate(rows: NightStop[], span: number): NightStop[] {
  if (span <= 0) return rows.map((row) => ({ ...row, nights: 0 }))
  const planned = rows.reduce((sum, row) => sum + row.nights, 0)
  if (planned === 0 && rows.length > 0) {
    return rows.map((row, index) => (index === 0 ? { ...row, nights: span } : row))
  }
  let left = span
  return rows.map((row) => {
    const nights = Math.min(row.nights, left)
    left -= nights
    return { ...row, nights }
  })
}

function swap(stops: NightStop[], index: number, direction: -1 | 1): NightStop[] {
  const next = index + direction
  if (next < 0 || next >= stops.length) return stops
  const copy = [...stops]
  const current = copy[index]
  copy[index] = copy[next]
  copy[next] = current
  return copy
}

function shiftMonth(monthKey: string, offset: number): string {
  const [year, month] = monthKey.split('-').map(Number)
  const utc = new Date(Date.UTC(year, month - 1 + offset, 1))
  return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, '0')}`
}

function monthName(year: number, month: number): string {
  return formatDayName(`${year}-${String(month).padStart(2, '0')}-01`).replace(/^\d+\s/, '')
}

function Icon({ name }: { name: 'up' | 'down' | 'bin' | 'close' | 'plus' }) {
  const path =
    name === 'up'
      ? 'M6 14.5 12 8l6 6.5'
      : name === 'down'
        ? 'M6 9.5 12 16l6-6.5'
        : name === 'plus'
          ? 'M12 6v12M6 12h12'
          : name === 'close'
            ? 'M7 7l10 10M17 7 7 17'
            : 'M9 7h6M8 9h8m-7.2 0 .6 10h5.2l.6-10M10.5 12v5m3-5v5'
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="trip-glyph">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
