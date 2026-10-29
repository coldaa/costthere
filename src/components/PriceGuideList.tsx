import type { CatalogueCountry } from '../data/catalogue'
import type { PriceGuide } from '../data/price-guides'
import { renderGuideSection } from '../../scripts/guide-html.mjs'

export function PriceGuideList({
  guide,
  country,
  name,
}: {
  guide: PriceGuide
  country: CatalogueCountry
  name: string
}) {
  const html = renderGuideSection({ name, items: guide.items, groups: guide.groups }, country)
  return <div dangerouslySetInnerHTML={{ __html: html }} />
}
