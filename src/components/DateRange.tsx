import { useState } from 'react'
import { formatDay, formatDayName, nightsBetween } from '../features/trip/trip'
import { todayOnThisPhone } from '../features/trip/today'

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

export function DateRange({
  start,
  end,
  open,
  onToggle,
  onChange,
}: {
  start: string
  end: string
  open: boolean
  /** Without it the calendar stays open and the summary is plain text. */
  onToggle?: () => void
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

  const summary = (
    <>
      <RangeLabel from={from} to={to} />
      {from ? (
        <span className={to ? 'trip-date-nights' : 'trip-date-nights is-reserved'} aria-hidden={to ? undefined : true}>
          {to ? `${nights} ${nights === 1 ? 'night' : 'nights'}` : '0 nights'}
        </span>
      ) : null}
    </>
  )

  return (
    <>
      {onToggle ? (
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
          {summary}
        </button>
      ) : (
        <p className="trip-date-summary" aria-live="polite">
          {summary}
        </p>
      )}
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

function shiftMonth(monthKey: string, offset: number): string {
  const [year, month] = monthKey.split('-').map(Number)
  const utc = new Date(Date.UTC(year, month - 1 + offset, 1))
  return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, '0')}`
}

function monthName(year: number, month: number): string {
  return formatDayName(`${year}-${String(month).padStart(2, '0')}-01`).replace(/^\d+\s/, '')
}

