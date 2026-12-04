import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadCatalogue, renderPlacePage, repoRoot, validateCatalogue } from '../../../scripts/render-guides.mjs'

const catalogue = loadCatalogue(repoRoot, { generatedLinks: false })
const CUSCO_WIDGET =
  'https://tpwidg.com/content?currency=USD&trs=598643&shmarker=803564&locale=en-US&city_id=96624&category=3&amount=3&powered_by=false&campaign_id=137&promo_id=4497'

function placeEntry(slug: string) {
  const place = catalogue.places.find((entry) => entry.slug === slug)
  if (!place) throw new Error(`${slug} missing from catalogue`)
  return place
}

function renderPlace(place: ReturnType<typeof placeEntry>) {
  const country = catalogue.countries.find((entry) => entry.slug === place.countrySlug)
  if (!country) throw new Error(`${place.countrySlug} missing from catalogue`)
  return renderPlacePage({
    place,
    country,
    siblings: [{ slug: 'lima', countrySlug: 'peru', name: 'Lima' }],
    siteUrl: 'https://costthere.com',
    stylesheetHref: '/assets/index.css',
    converterTags: '',
  })
}

function parse(html: string) {
  return new DOMParser().parseFromString(html, 'text/html')
}

function withCuscoTours(tours: unknown) {
  return {
    ...catalogue,
    places: catalogue.places.map((entry) => (entry.slug === 'cusco' ? { ...entry, tours } : entry)),
  }
}

describe('tours ticket on a place page', () => {
  it('sits after the converter and before the other places, and loads nothing until tapped', () => {
    const html = renderPlace(placeEntry('cusco'))
    const doc = parse(html)
    const section = doc.querySelector('section.place-tours')
    expect(section?.querySelector('h2')?.textContent).toBe('Things to do in Cusco')

    const converter = doc.getElementById('converter-root')!
    const others = doc.querySelector('nav[aria-label="Other places in Peru"]')!
    expect(converter.compareDocumentPosition(section!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(section!.compareDocumentPosition(others) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    expect(section!.querySelector('.tours-slot')?.getAttribute('data-widget')).toBe(CUSCO_WIDGET)
    expect(html).not.toMatch(/src="https:\/\/tpwidg\.com/)
    expect(html).not.toMatch(/klook\.com/)
  })

  it('names the button for the place and says what the tap loads before it is tapped', () => {
    document.body.innerHTML = parse(renderPlace(placeEntry('cusco'))).querySelector('section.place-tours')!.outerHTML
    const button = document.querySelector('button.tours-ticket')!
    const labelled = button.getAttribute('aria-labelledby')!
    const described = button.getAttribute('aria-describedby')!.split(' ')
    expect(document.getElementById(labelled)?.textContent).toBe('Show activities and tours in Cusco')
    expect(described.map((id) => document.getElementById(id)?.textContent)).toEqual([
      'Machu Picchu trips, Rainbow Mountain hikes and cooking classes',
      'Shows Klook’s prices and reviews here. Klook may set cookies.',
    ])
  })

  it('falls back to a general teaser', () => {
    const { teaser: _teaser, ...tours } = placeEntry('cusco').tours!
    const html = renderPlace({ ...placeEntry('cusco'), tours })
    expect(parse(html).getElementById('tours-teaser')?.textContent).toBe(
      'Day trips, tours and classes, with prices and reviews',
    )
  })

  it('leaves a place with no widget alone', () => {
    const html = renderPlace(placeEntry('arequipa'))
    expect(parse(html).querySelector('.place-tours')).toBeNull()
    expect(html).not.toContain('tours-ticket')
  })
})

describe('tours widget in the catalogue', () => {
  it('accepts the Cusco widget', () => {
    expect(() => validateCatalogue(catalogue)).not.toThrow()
  })

  it('rejects a widget from another host, one with no city, and an empty teaser', () => {
    expect(() => validateCatalogue(withCuscoTours({ widget: 'https://example.com/content?city_id=96624' }))).toThrow(
      'peru/cusco has a tours widget that is not a tpwidg.com link with a city',
    )
    expect(() => validateCatalogue(withCuscoTours({ widget: 'https://tpwidg.com/content?currency=USD' }))).toThrow(
      'peru/cusco has a tours widget that is not a tpwidg.com link with a city',
    )
    expect(() => validateCatalogue(withCuscoTours({ widget: CUSCO_WIDGET, teaser: ' ' }))).toThrow(
      'peru/cusco has an empty tours teaser',
    )
  })
})

describe('tapping the tours ticket', () => {
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  function mountCusco() {
    const doc = parse(renderPlace(placeEntry('cusco')))
    const section = doc.querySelector('section.place-tours')!
    const script = [...doc.querySelectorAll('script')].find((element) => element.textContent?.includes('tours-slot'))!
    document.body.innerHTML = section.outerHTML
    new Function(script.textContent!)()
    document.querySelector<HTMLButtonElement>('button.tours-ticket')!.click()
    return document.querySelector<HTMLElement>('.tours-frame')!
  }

  it('swaps the ticket for the widget script and a loading status, and moves focus there', () => {
    const frame = mountCusco()
    expect(document.querySelector('button.tours-ticket')).toBeNull()
    expect(frame.querySelector('script')?.getAttribute('src')).toBe(CUSCO_WIDGET)
    expect(frame.getAttribute('aria-busy')).toBe('true')
    expect(frame.querySelector('[role="status"]')?.textContent).toBe('Loading activities and tours from Klook…')
    expect(document.activeElement).toBe(frame)
    expect(document.querySelector('.tours-note')?.textContent).toBe('Listings and prices from Klook, a booking partner.')
  })

  it('drops the status once Klook’s iframe arrives', async () => {
    const frame = mountCusco()
    frame.appendChild(document.createElement('iframe'))
    await new Promise((resolve) => setTimeout(resolve))
    expect(frame.hasAttribute('aria-busy')).toBe(false)
    expect(frame.querySelector('[role="status"]')).toBeNull()
  })

  it('says the listings did not load when the script is blocked', () => {
    const frame = mountCusco()
    frame.querySelector('script')!.dispatchEvent(new Event('error'))
    expect(frame.hasAttribute('aria-busy')).toBe(false)
    expect(frame.querySelector('[role="status"]')?.textContent).toBe(
      'Klook’s listings did not load. An ad blocker or a weak connection can stop them.',
    )
  })

  it('gives up after fifteen seconds with no iframe', () => {
    vi.useFakeTimers()
    const frame = mountCusco()
    vi.advanceTimersByTime(15000)
    expect(frame.querySelector('[role="status"]')?.textContent).toMatch(/did not load/)
  })
})

describe('tours in the home currency', () => {
  afterEach(() => {
    localStorage.clear()
    document.body.innerHTML = ''
  })

  function tappedSrc(home: string | null) {
    if (home) localStorage.setItem('trip-money-home-currency', home)
    const doc = parse(renderPlace(placeEntry('cusco')))
    const script = [...doc.querySelectorAll('script')].find((element) => element.textContent?.includes('tours-slot'))!
    document.body.innerHTML = doc.querySelector('section.place-tours')!.outerHTML
    new Function(script.textContent!)()
    document.querySelector<HTMLButtonElement>('button.tours-ticket')!.click()
    return document.querySelector('.tours-frame script')!.getAttribute('src')!
  }

  it('asks Klook for pounds, Australian or Canadian dollars when that is the saved currency', () => {
    expect(tappedSrc('GBP')).toBe(CUSCO_WIDGET.replace('currency=USD', 'currency=GBP'))
    localStorage.clear()
    expect(tappedSrc('AUD')).toContain('currency=AUD&')
  })

  it('keeps dollars for euros, which Klook does not offer, and when nothing is saved', () => {
    expect(tappedSrc('EUR')).toBe(CUSCO_WIDGET)
    localStorage.clear()
    expect(tappedSrc(null)).toBe(CUSCO_WIDGET)
  })
})

describe('tours on Tokyo', () => {
  it('shows the Tokyo ticket with the general teaser and a privacy link', () => {
    const doc = parse(renderPlace(placeEntry('tokyo')))
    expect(doc.getElementById('tours-cta')?.textContent).toBe('Show activities and tours in Tokyo')
    expect(doc.getElementById('tours-teaser')?.textContent).toBe('Day trips, tours and classes, with prices and reviews')
    expect(doc.querySelector('.tours-slot')?.getAttribute('data-widget')).toContain('city_id=28&')
    expect(doc.querySelector('.tours-privacy a')?.getAttribute('href')).toBe('/privacy')
  })
})
