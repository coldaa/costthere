import { describe, expect, it } from 'vitest'
import { CITY_ITEM_IDS, TREK_ITEM_IDS } from './types'
import {
  CITY_ITEM_IDS as SCRIPT_CITY_IDS,
  loadCatalogue,
  renderPlacePage,
  renderSitemap,
  repoRoot,
  TREK_ITEM_IDS as SCRIPT_TREK_IDS,
  validateCatalogue,
} from '../../../scripts/render-guides.mjs'

const root = repoRoot

describe('city page renderer', () => {
  const catalogue = loadCatalogue(root)
  const bogota = catalogue.places.find((place) => place.slug === 'bogota')
  const colombia = catalogue.countries.find((country) => country.slug === 'colombia')

  it('accepts the committed catalogue and keeps the item baskets in step', () => {
    expect(SCRIPT_CITY_IDS).toEqual([...CITY_ITEM_IDS])
    expect(SCRIPT_TREK_IDS).toEqual([...TREK_ITEM_IDS])
    expect(() => validateCatalogue(catalogue)).not.toThrow()
    expect(catalogue.places).toHaveLength(11)
  })

  it('writes Bogotá as local-currency HTML with one canonical URL', () => {
    if (!bogota || !colombia) throw new Error('Bogotá missing from catalogue')
    const siblings = catalogue.places.filter((place) => place.countrySlug === 'colombia' && place.slug !== 'bogota')
    const html = renderPlacePage({
      place: bogota,
      country: colombia,
      siblings,
      siteUrl: 'https://trip-money.up.railway.app',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })

    expect(html).toContain('Casual lunch')
    expect(html).toContain('>CostThere</a>')
    expect(html).toContain('| CostThere')
    expect(html).not.toContain('>Trip Money</a>')
    expect(html).not.toContain('| Trip Money')
    expect(html).not.toContain('Currency Converter')
    expect(html).toContain('COP 12,000 to 22,000')
    expect(html).toContain('href="https://trip-money.up.railway.app/colombia/bogota"')
    expect(html).toContain('https://ruta-colombia.com/bogota/real-estate/cost-of-living-bogota-2026/')
    expect(html).toContain('"priceCurrency":"COP"')
    expect(html).toContain('"lowPrice":12000')
    expect(html).toContain('Sources checked September 2026')
    expect(html.toLowerCase()).not.toContain('verified')
    expect(html).not.toContain('?currency')
    expect(html).not.toContain('id="root"')
    expect(html).toContain('href="/colombia/cartagena"')
    expect(html).toContain('id="converter-root"')
    expect(html).toContain('data-currency="COP"')
    expect(html).toContain('src="/assets/place.js"')
    expect(html).toContain('https://static.cloudflareinsights.com/beacon.min.js')
    expect(html).toContain('98b8445304d143d4847d072365423f3a')
  })

  it('lists each country hub and place once in the sitemap, with no currency variant', () => {
    const xml = renderSitemap(catalogue, 'https://trip-money.up.railway.app')
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
    expect(locs).toHaveLength(catalogue.countries.length + catalogue.places.length)
    expect(locs).toContain('https://trip-money.up.railway.app/colombia')
    expect(locs).toContain('https://trip-money.up.railway.app/peru')
    expect(locs).toContain('https://trip-money.up.railway.app/peru/salkantay')
    expect(locs.some((loc) => loc.includes('?'))).toBe(false)
    expect(xml.toLowerCase()).not.toContain('gbp')
  })
})
