import { useId } from 'react'
import type { CatalogueCountry } from '../data/catalogue'
import { formatRange, localToHome } from '../features/converter/conversion'
import type { HomeCurrency } from '../features/converter/home-currency'
import { readDailySpend } from '../features/place/daily-spend'
import type { RateSnapshot } from '../features/rates/fallback-rates'
import type { Trip } from '../features/trip/trip'
import { tripTotal, type NotCountedReason } from '../features/trip/trip-total'

const REASON: Record<NotCountedReason, string> = {
  other: 'no price guide',
  'no-nights': 'no nights set',
  'no-spend': 'no daily spend yet',
}

type TripTotalProps = {
  trip: Trip
  rates: RateSnapshot | null
  home: HomeCurrency
}

// Built from this phone's daily spends, so a recipient of the trip link sees
// their own total. Nothing here is written to the link or the kept trip.
export function TripTotal({ trip, rates, home }: TripTotalProps) {
  const headingId = useId()
  const total = tripTotal(trip, (slug) => readDailySpend(slug), rates, home)
  const counted = total.countries.length > 0

  return (
    <section className="trip-total" aria-labelledby={headingId}>
      <h2 id={headingId}>Trip total</h2>
      {!counted ? (
        <p className="trip-total-empty">No total yet. Pick a day&apos;s spending on a stop&apos;s guide.</p>
      ) : total.home ? (
        <>
          <p className="trip-total-figure">{homeRange(total.home.low, total.home.high, home)}</p>
          <p className="trip-total-note">At today&apos;s reference rate. Cards and cash will cost more.</p>
        </>
      ) : (
        <ul className="trip-total-local">
          {total.countries.map((subtotal) => (
            <li key={subtotal.country.slug}>{`${subtotal.country.name}: ${localRange(subtotal.low, subtotal.high, subtotal.country)}`}</li>
          ))}
        </ul>
      )}
      <details className="trip-total-breakdown">
        <summary>Breakdown</summary>
        {total.countries.map((subtotal) => (
          <div key={subtotal.country.slug} className="trip-total-country">
            <h3>{subtotal.country.name}</h3>
            <p>
              {[
                localRange(subtotal.low, subtotal.high, subtotal.country),
                rates
                  ? homeRange(
                      localToHome(subtotal.low, subtotal.country, rates, home),
                      localToHome(subtotal.high, subtotal.country, rates, home),
                      home,
                    )
                  : null,
              ]
                .filter(Boolean)
                .join(', ')}
            </p>
            <ul>
              {subtotal.stops.map((stop) => (
                <li key={stop.slug}>
                  {`${stop.name}: ${formatRange(stop.dayLow, stop.dayHigh, subtotal.country)} a day, ${stop.nights} ${
                    stop.nights === 1 ? 'night' : 'nights'
                  }`}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {total.notCounted.length > 0 ? (
          <div className="trip-total-country">
            <h3>Not counted</h3>
            <ul>
              {total.notCounted.map((stop, index) => {
                const text = `${stop.name}: ${REASON[stop.reason]}`
                return <li key={`${stop.name}-${index}`}>{stop.href ? <a href={stop.href}>{text}</a> : text}</li>
              })}
            </ul>
          </div>
        ) : null}
      </details>
    </section>
  )
}

// Totals read as whole units: the figures are a reference, not a receipt.
function localRange(low: number, high: number, country: CatalogueCountry): string {
  return formatRange(Math.round(low), Math.round(high), { ...country, minorUnits: 0 })
}

function homeRange(low: number, high: number, home: HomeCurrency): string {
  const format = new Intl.NumberFormat('en-GB', { style: 'currency', currency: home, maximumFractionDigits: 0 })
  const lowText = format.format(low)
  const highText = format.format(high)
  return lowText === highText ? lowText : `${lowText} to ${highText}`
}
