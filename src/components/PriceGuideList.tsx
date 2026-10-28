import type { CatalogueCountry } from '../data/catalogue'
import type { PriceGuide } from '../data/price-guides'
import { formatRange } from '../features/converter/conversion'

export function PriceGuideList({ guide, country }: { guide: PriceGuide; country: CatalogueCountry }) {
  return (
    <section className="guide" aria-label={`${guide.destinationId} price guide`}>
      <ol className="guide-list">
        {guide.items.map((item) => (
          <li key={item.id}>
            <div className="guide-row">
              <span>{item.label}</span>
              <strong>{formatRange(item.low, item.high, country)}</strong>
            </div>
            <p>{item.context}</p>
          </li>
        ))}
      </ol>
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
