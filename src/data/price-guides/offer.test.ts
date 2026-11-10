import { describe, expect, it } from 'vitest'
import { FALLBACK_RATES } from '../../features/rates/fallback-rates'
import { clearPlaceRangeTranslations, fillPlaceRangeTranslations } from '../../features/place/range-translation'
import { country } from '../catalogue'
import { loadCatalogue, renderPlacePage, repoRoot, validateCatalogue } from '../../../scripts/render-guides.mjs'
import { applyOfferLinks } from '../../../scripts/offer-links.mjs'

const catalogue = loadCatalogue(repoRoot, { generatedLinks: false })

function renderPlace(slug: string) {
  const place = catalogue.places.find((entry) => entry.slug === slug)
  if (!place) throw new Error(`${slug} missing from catalogue`)
  const country = catalogue.countries.find((entry) => entry.slug === place.countrySlug)
  if (!country) throw new Error(`${place.countrySlug} missing from catalogue`)
  return renderPlacePage({
    place,
    country,
    siblings: [],
    siteUrl: 'https://costthere.com',
    stylesheetHref: '/assets/index.css',
    converterTags: '',
  })
}

function guide(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const section = doc.querySelector('section.guide')
  if (!section) throw new Error('No guide section')
  return { doc, section }
}

describe('eSIM offer on a place guide', () => {
  it('ends the Cusco guide with the Peru eSIM offer on Cusco’s own link', () => {
    const { section } = guide(renderPlace('cusco'))
    const offer = section.querySelector('.guide-offer')
    expect(offer).not.toBeNull()

    const items = [...section.querySelectorAll('.guide-list > li')]
    expect(items.at(-1)).toBe(offer)

    const link = offer!.querySelector('a')
    expect(link?.getAttribute('href')).toBe('https://airalo.tpo.lv/raz3GDN6')
    expect(link?.getAttribute('rel')).toContain('sponsored')
    expect(link?.getAttribute('target')).toBe('_blank')
    expect(offer!.textContent).toContain('Partner link')
    expect(offer!.textContent).toContain('Compare plans')
    expect(offer!.querySelector('.guide-band-body p')?.textContent).toBe(
      'The lower price is for 1 GB over 7 days, the upper for 10 GB over 30 days. Buy it before you travel: the plan only starts when you connect in Peru.',
    )
    expect(offer!.querySelector('strong')?.textContent).toBe('US$4.50 to US$29.00')
    const row = offer!.querySelector<HTMLElement>('.offer-row')
    expect(row?.dataset.usdLow).toBe('4.5')
    expect(row?.dataset.usdHigh).toBe('29')
  })

  it('uses Cartagena’s own link and the Colombia prices', () => {
    const { section } = guide(renderPlace('cartagena'))
    const offer = section.querySelector('.guide-offer')
    expect(offer?.querySelector('a')?.getAttribute('href')).toBe('https://airalo.tpo.lv/uY5gkmFt')
    expect(offer?.querySelector('strong')?.textContent).toBe('US$4.50 to US$28.00')
  })

  it('cannot be added to daily spend', () => {
    const { section } = guide(renderPlace('cusco'))
    expect(section.querySelector('.guide-offer .spend-toggle')).toBeNull()
  })

  it('shows no offer on a place without its own link', () => {
    for (const slug of ['lima', 'bogota', 'salkantay', 'tokyo']) {
      const { section } = guide(renderPlace(slug))
      expect(section.querySelector('.guide-offer')).toBeNull()
    }
  })

  it('keeps the offer out of the structured data', () => {
    const { doc } = guide(renderPlace('cusco'))
    const ld = [...doc.querySelectorAll('script[type="application/ld+json"]')].map((node) => node.textContent).join('')
    expect(ld).not.toMatch(/esim|airalo/i)
  })
})

describe('offer validation', () => {
  const peru = catalogue.countries.find((entry) => entry.slug === 'peru')!
  const tokyo = catalogue.places.find((entry) => entry.slug === 'tokyo')!

  function withPeruOffer(change: Record<string, unknown>) {
    return {
      ...catalogue,
      countries: catalogue.countries.map((entry) =>
        entry.slug === 'peru' ? { ...entry, offer: { ...peru.offer, ...change } } : entry,
      ),
    }
  }

  it('accepts the committed offers', () => {
    expect(() => validateCatalogue(catalogue)).not.toThrow()
  })

  it('rejects an offer link that is not https, and allows a missing one', () => {
    expect(() => validateCatalogue(withPeruOffer({ countryLink: undefined }))).not.toThrow()
    expect(() => validateCatalogue(withPeruOffer({ countryLink: 'airalo' }))).toThrow('Country peru offer has a bad countryLink')
    expect(() => validateCatalogue(withPeruOffer({ tripLink: 'http://airalo.tpo.lv/x' }))).toThrow(
      'Country peru offer has a bad tripLink',
    )
  })

  it('rejects a plan without a label or a positive price', () => {
    expect(() => validateCatalogue(withPeruOffer({ low: { plan: '', usd: 4.5 } }))).toThrow(
      'Country peru offer low plan needs a label',
    )
    expect(() => validateCatalogue(withPeruOffer({ high: { plan: '10 GB over 30 days', usd: 0 } }))).toThrow(
      'Country peru offer high plan needs a positive price',
    )
  })

  it('rejects a low price above the high price', () => {
    expect(() => validateCatalogue(withPeruOffer({ low: { plan: '1 GB over 7 days', usd: 40 } }))).toThrow(
      'Country peru offer low price is above its high price',
    )
  })

  it('rejects a bad place link, or a place link in a country with no offer', () => {
    const withTokyoLink = (offerLink: string) => ({
      countries: catalogue.countries.map((entry) => (entry.slug === 'japan' ? { ...entry, offer: undefined } : entry)),
      places: catalogue.places.map((entry) => (entry.slug === 'tokyo' ? { ...tokyo, offerLink } : entry)),
    })
    expect(() => validateCatalogue(withTokyoLink('https://airalo.tpo.lv/x'))).toThrow(
      'japan/tokyo has an offer link but japan has no offer',
    )
    const cusco = catalogue.places.find((entry) => entry.slug === 'cusco')!
    const badCusco = {
      ...catalogue,
      places: catalogue.places.map((entry) => (entry.slug === 'cusco' ? { ...cusco, offerLink: 'airalo' } : entry)),
    }
    expect(() => validateCatalogue(badCusco)).toThrow('peru/cusco has an offer link that is not https')
  })
})

describe('offer price in home currency', () => {
  const peru = country('peru')!

  function mountCusco() {
    document.body.innerHTML = guide(renderPlace('cusco')).section.outerHTML
    return () => document.querySelector('.guide-offer strong')?.textContent
  }

  it('shows the partner’s price in the traveller’s home currency only', () => {
    const shown = mountCusco()
    fillPlaceRangeTranslations('GBP', FALLBACK_RATES, peru)
    expect(shown()).toBe('£3.37 to £21.70')
    expect(document.querySelector('.guide-offer .range-home')).toBeNull()
  })

  it('shows the exact partner price to a dollar traveller', () => {
    const shown = mountCusco()
    fillPlaceRangeTranslations('EUR', FALLBACK_RATES, peru)
    fillPlaceRangeTranslations('USD', FALLBACK_RATES, peru)
    expect(shown()).toBe('US$4.50 to US$29.00')
  })

  it('falls back to the partner’s dollars when there is no rate', () => {
    const shown = mountCusco()
    fillPlaceRangeTranslations('GBP', FALLBACK_RATES, peru)
    clearPlaceRangeTranslations()
    expect(shown()).toBe('US$4.50 to US$29.00')
  })
})

describe('a generated eSIM link', () => {
  it('gives a Japan place the Japan offer once it has a link', () => {
    const merged = applyOfferLinks(catalogue, { places: { niseko: 'https://airalo.tpo.lv/niseko' }, countries: {} })
    expect(() => validateCatalogue(merged)).not.toThrow()
    const niseko = merged.places.find((entry) => entry.slug === 'niseko')!
    const japan = merged.countries.find((entry) => entry.slug === 'japan')!
    const html = renderPlacePage({
      place: niseko,
      country: japan,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '',
    })
    const offer = guide(html).section.querySelector('.guide-offer')
    expect(offer?.querySelector('a')?.getAttribute('href')).toBe('https://airalo.tpo.lv/niseko')
    expect(offer?.querySelector('strong')?.textContent).toBe('US$4.50 to US$18.00')
    expect(offer?.textContent).toContain('connect in Japan')
  })
})
