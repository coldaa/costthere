import { formatLocal, type LocalCurrency } from '../features/converter/conversion'
import type { PriceGuide } from '../data/price-guides'

function formatRange(low: number, high: number, currency: LocalCurrency): string {
  if (low === high) return formatLocal(low, currency)
  const highText = formatLocal(high, currency)
  const prefix = currency === 'COP' ? 'COP ' : 'S/ '
  return `${formatLocal(low, currency)} to ${highText.replace(prefix, '')}`
}

export function PriceGuideList({ guide, currency }: { guide: PriceGuide; currency: LocalCurrency }) {
  return (
    <section className="guide" aria-label={`${guide.destinationId} price guide`}>
      <ol className="guide-list">
        {guide.items.map((item) => (
          <li key={item.id}>
            <div className="guide-row">
              <span>{item.label}</span>
              <strong>{formatRange(item.low, item.high, currency)}</strong>
            </div>
            <p>{item.context}</p>
          </li>
        ))}
      </ol>
      <p className="guide-note">
        Snapshot reviewed {guide.reviewDate}. Typical ranges, not live. Use them to judge a
        price in local currency without converting back to pounds first.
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
