import type { CatalogueCountry } from '../data/catalogue'
import type { HomeCurrency } from '../features/converter/home-currency'
import { offerPriceText } from '../features/place/range-translation'
import type { RateSnapshot } from '../features/rates/fallback-rates'
import { renderOfferCard } from '../../scripts/guide-html.mjs'

// The same card as the place guides, priced in home currency on render.
export function OfferList({
  countries,
  link,
  rates,
  home,
}: {
  countries: CatalogueCountry[]
  link: 'countryLink' | 'tripLink'
  rates: RateSnapshot | null
  home: HomeCurrency
}) {
  const cards = countries.flatMap((country) => {
    const offer = country.offer
    const href = offer?.[link]
    if (!offer || !href) return []
    const price = offerPriceText(offer.low.usd, offer.high.usd, rates, home)
    return [renderOfferCard({ ...offer, countryName: country.name, link: href }, price)]
  })
  if (cards.length === 0) return null
  return (
    <div className="guide-column offer-column">
      <ol className="guide-list guide-offers" dangerouslySetInnerHTML={{ __html: cards.join('\n') }} />
    </div>
  )
}
