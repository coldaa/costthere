import { describe, expect, it } from 'vitest'
import { loadCatalogue, renderPlacePage, repoRoot } from '../../../scripts/render-guides.mjs'

describe('Bogotá place page', () => {
  const catalogue = loadCatalogue(repoRoot)
  const bogota = catalogue.places.find((place) => place.slug === 'bogota')
  const colombia = catalogue.countries.find((country) => country.slug === 'colombia')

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
    expect(html).toContain('Typical prices in Bogotá, Colombia, sources checked September 2026.')
    expect(html).not.toContain('Casual lunch is COP 12,000 to 22,000')
    expect(html).toContain('<span>CostThere</span></a>')
    expect(html).toContain('class="masthead home-masthead"')
    expect(html).toContain('class="home-menu-trigger"')
    expect(html).toContain('href="/trip">My Trips</a>')
    expect(html).toContain('href="/colombia">Colombia prices</a>')
    expect(html).toContain('href="/peru">Peru prices</a>')
    expect(html).toContain('src="/logo-mark.png"')
    expect(html).toContain('| CostThere')
    expect(html).not.toContain('>Trip Money</a>')
    expect(html).not.toContain('| Trip Money')
    expect(html).not.toContain('Currency Converter')
    expect(html).toContain('COP 12,000 to 22,000')
    expect(html).toContain('href="https://trip-money.up.railway.app/colombia/bogota"')
    expect(html).toContain('https://ruta-colombia.com/bogota/real-estate/cost-of-living-bogota-2026/')
    expect(html).toContain('"priceCurrency":"COP"')
    expect(html).toContain('"lowPrice":12000')
    const sourcesNote = html.slice(html.indexOf('aria-label="Sources"'), html.indexOf('<ul class="sources">'))
    expect(sourcesNote).toContain(
      'Verified against Cost of living in Bogotá 2026, Ruta Colombia, Numbeo Bogotá prices, September 2026, and Colombia Magico cost of living, June 2026, sources checked September 2026.',
    )
    expect(sourcesNote.toLowerCase()).not.toContain('live')
    expect(sourcesNote.toLowerCase()).not.toContain('charged')
    expect(html.split('Verified against').length - 1).toBe(1)
    expect(html).toContain('<p class="guide-note">Typical ranges, not a live menu.</p>')
    expect(html.toLowerCase()).not.toContain('live price')
    expect(html.toLowerCase()).not.toContain('will be charged')
    const pickerAt = html.indexOf('id="place-picker"')
    const guideAt = html.indexOf('class="guide"')
    const converterAt = html.indexOf('id="converter-root"')
    const sourcesAt = html.indexOf('aria-label="Sources"')
    expect(pickerAt).toBeGreaterThan(-1)
    expect(pickerAt).toBeLessThan(guideAt)
    expect(guideAt).toBeLessThan(converterAt)
    expect(sourcesAt).toBeGreaterThan(converterAt)
    expect(html.indexOf('class="sources"')).toBeGreaterThan(sourcesAt)
    expect(html).not.toContain('?currency')
    expect(html).not.toContain('id="root"')
    expect(html).toContain('href="/colombia/cartagena"')
    expect(html).toContain('<h2>Currency converter</h2>')
    expect(html.indexOf('<h2>Currency converter</h2>')).toBeGreaterThan(guideAt)
    expect(html.indexOf('<h2>Currency converter</h2>')).toBeLessThan(converterAt)
    expect(html).toContain('id="converter-root"')
    expect(html).toContain('data-currency="COP"')
    expect(html).toContain('data-place="bogota"')
    expect(html).not.toContain('noindex')
    expect(html).toContain('src="/assets/place.js"')
    expect(html).toContain('https://static.cloudflareinsights.com/beacon.min.js')
    expect(html).toContain('98b8445304d143d4847d072365423f3a')
  })
})
