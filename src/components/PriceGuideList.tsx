import { Fragment } from 'react'
import type { CatalogueCountry } from '../data/catalogue'
import type { PriceGuide, PriceItem } from '../data/price-guides'
import { formatRange } from '../features/converter/conversion'

const BAND_ORDER = ['budget', 'mid-range', 'luxury'] as const
const BAND_LABEL = { budget: 'Budget', 'mid-range': 'Mid-range', luxury: 'Luxury' } as const

function isBanded(item: PriceItem): item is Extract<PriceItem, { bands: unknown }> {
  return 'bands' in item
}

function orderedBands(item: Extract<PriceItem, { bands: unknown }>) {
  return BAND_ORDER.flatMap((name) => {
    const band = item.bands.find((entry) => entry.name === name)
    return band ? [band] : []
  })
}

function GuideItems({ items, country }: { items: PriceItem[]; country: CatalogueCountry }) {
  return (
    <ol className="guide-list">
      {items.map((item) =>
        isBanded(item) ? (
          <li key={item.id}>
            <h3>{item.label}</h3>
            <ol className="guide-bands">
              {orderedBands(item).map((band) => (
                <li key={band.name} className={band.name === 'mid-range' ? 'guide-band guide-band-mid' : `guide-band guide-band-${band.name}`}>
                  <div className="guide-row">
                    <span>{BAND_LABEL[band.name]}</span>
                    <strong>{formatRange(band.low, band.high, country)}</strong>
                  </div>
                  <p>{band.buys}</p>
                </li>
              ))}
            </ol>
          </li>
        ) : (
          <li key={item.id}>
            <div className="guide-row">
              <span>{item.label}</span>
              <strong>{formatRange(item.low, item.high, country)}</strong>
            </div>
            <p>{item.context}</p>
          </li>
        ),
      )}
    </ol>
  )
}

export function PriceGuideList({ guide, country }: { guide: PriceGuide; country: CatalogueCountry }) {
  const groups = guide.groups ?? []
  return (
    <section className="guide" aria-label={`${guide.destinationId} price guide`}>
      {groups.length === 0 ? (
        <GuideItems items={guide.items} country={country} />
      ) : (
        groups.map((group) => (
          <Fragment key={group.heading}>
            <h2>{group.heading}</h2>
            <GuideItems
              items={group.items.flatMap((id) => {
                const item = guide.items.find((entry) => entry.id === id)
                return item ? [item] : []
              })}
              country={country}
            />
          </Fragment>
        ))
      )}
      <p className="guide-note">
        Snapshot reviewed {guide.reviewDate}. Typical ranges, not live. Use them to judge a
        price in local currency before you convert it.
      </p>
      <ul className="sources">
        {guide.sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
