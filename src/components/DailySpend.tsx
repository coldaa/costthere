import { useEffect, useId, useRef, useState } from 'react'
import type { CatalogueCountry } from '../data/catalogue'
import type { PriceItem } from '../data/price-guides/types'
import { formatRange } from '../features/converter/conversion'
import type { HomeCurrency } from '../features/converter/home-currency'
import { MAX_QUANTITY, priceDay, setQuantity, type BandName, type SpendLine } from '../features/place/daily-spend'
import { homeRangeText } from '../features/place/range-translation'
import type { RateSnapshot } from '../features/rates/fallback-rates'

const BAND_LABEL: Record<BandName, string> = { budget: 'Budget', 'mid-range': 'Mid-range', luxury: 'Luxury' }

export type DailySpendTripAction =
  | { kind: 'button'; label: string; onClick: () => void }
  | { kind: 'link'; label: string; href: string }

type DailySpendProps = {
  placeName: string
  items: readonly PriceItem[]
  country: CatalogueCountry
  rates: RateSnapshot | null
  home: HomeCurrency
  lines: readonly SpendLine[]
  onChange: (lines: SpendLine[]) => void
  nights: number
  trip: DailySpendTripAction | null
}

export function DailySpend({ placeName, items, country, rates, home, lines, onChange, nights, trip }: DailySpendProps) {
  const headingId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const [inView, setInView] = useState(false)
  const day = priceDay(lines, items)
  const count = day.lines.reduce((sum, line) => sum + line.quantity, 0)
  const empty = count === 0
  const total = formatRange(day.low, day.high, country)
  const homeTotal = rates ? homeRangeText(day.low, day.high, country, rates, home) : null
  const announcement = useAnnouncement(empty ? '' : `Daily spend in ${placeName}: ${total}`)

  useEffect(() => {
    const section = sectionRef.current
    if (empty || !section || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.15 })
    observer.observe(section)
    return () => observer.disconnect()
  }, [empty])

  if (empty) {
    return (
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    )
  }

  function showDay() {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    sectionRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    sectionRef.current?.focus({ preventScroll: true })
  }

  return (
    <>
      <section ref={sectionRef} className="day-spend" id="day-spend" aria-labelledby={headingId} tabIndex={-1}>
        <div className="day-spend-head">
          <h2 id={headingId}>{`Your day in ${placeName}`}</h2>
          <button type="button" className="day-spend-clear" onClick={() => onChange([])}>
            Clear
          </button>
        </div>
        <ul className="day-spend-lines">
          {day.lines.map((line) => {
            const name = line.band ? `${line.label}, ${BAND_LABEL[line.band]}` : line.label
            const each = line.quantity > 1 ? formatRange(line.low / line.quantity, line.high / line.quantity, country) : null
            return (
              <li key={`${line.item}:${line.band ?? 'range'}`} className="day-spend-line">
                <span className="day-spend-what">
                  <span className="day-spend-item">{line.label}</span>
                  {line.band ? (
                    <span className={`day-spend-band day-spend-band-${line.band === 'mid-range' ? 'mid' : line.band}`}>
                      {BAND_LABEL[line.band]}
                    </span>
                  ) : null}
                </span>
                <span className="day-spend-qty" role="group" aria-label={`How many: ${name}`}>
                  <button
                    type="button"
                    aria-label={line.quantity === 1 ? `Remove ${name}` : `One fewer: ${name}`}
                    onClick={() => onChange(setQuantity(lines, line.item, line.band, line.quantity - 1))}
                  >
                    <span aria-hidden="true">−</span>
                  </button>
                  <output aria-live="polite">{line.quantity}</output>
                  <button
                    type="button"
                    aria-label={`One more: ${name}`}
                    disabled={line.quantity >= MAX_QUANTITY}
                    onClick={() => onChange(setQuantity(lines, line.item, line.band, line.quantity + 1))}
                  >
                    <span aria-hidden="true">+</span>
                  </button>
                </span>
                <span className="day-spend-amount">
                  <strong>{formatRange(line.low, line.high, country)}</strong>
                  {each ? <span>{`${each} each`}</span> : null}
                </span>
              </li>
            )
          })}
        </ul>
        <div className="day-spend-total">
          <span>About</span>
          <span className="day-spend-total-figures">
            <strong>
              {total}
              <span className="day-spend-per"> a day</span>
            </strong>
            {homeTotal ? <span>{homeTotal}</span> : null}
          </span>
        </div>
        {nights > 0 ? (
          <p className="day-spend-stay">
            <span>{`${nights} ${nights === 1 ? 'night' : 'nights'} on your trip`}</span>
            <strong>{formatRange(day.low * nights, day.high * nights, country)}</strong>
          </p>
        ) : trip ? (
          <p className="day-spend-hint">{`Put your nights in ${placeName} on a trip and this becomes the cost of your stay.`}</p>
        ) : null}
        {trip?.kind === 'button' ? (
          <button type="button" className="day-spend-trip" onClick={trip.onClick}>
            {trip.label}
          </button>
        ) : null}
        {trip?.kind === 'link' ? (
          <a className="day-spend-trip" href={trip.href}>
            {trip.label}
          </a>
        ) : null}
      </section>
      <button type="button" className="day-spend-bar" data-hidden={inView ? 'true' : undefined} onClick={showDay}>
        <span className="day-spend-bar-text">
          <span className="day-spend-bar-label">
            Daily spend
            <span className="day-spend-bar-count">{count}</span>
          </span>
          <strong>{total}</strong>
        </span>
        <span className="day-spend-bar-go" aria-hidden="true" />
      </button>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </>
  )
}

function useAnnouncement(message: string): string {
  const [last, setLast] = useState(message)
  const [said, setSaid] = useState('')
  if (message !== last) {
    setLast(message)
    setSaid(message || 'Daily spend cleared')
  }
  return said
}
