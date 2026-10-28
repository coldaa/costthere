import { afterEach, describe, expect, it, vi } from 'vitest'
import { HOME_CURRENCY_KEY, homeCurrencyName, readHomeCurrency } from '../../features/converter/home-currency'
import { placesForCountry } from '../catalogue'
import { CITY_ITEM_IDS, TREK_ITEM_IDS } from './types'
import {
  CITY_ITEM_IDS as SCRIPT_CITY_IDS,
  loadCatalogue,
  renderHomePage,
  renderNotFound,
  renderPlacePage,
  renderSitemap,
  serveRewrites,
  tripShellHtml,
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
    const nameless = {
      ...catalogue,
      countries: catalogue.countries.map((item) =>
        item.slug === 'peru' ? { ...item, currencyName: '' } : item,
      ),
    }
    expect(() => validateCatalogue(nameless)).toThrow('Country peru is missing a currency name')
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
    expect(html).toContain('Typical prices in Bogotá, Colombia, sources checked September 2026.')
    expect(html).not.toContain('Casual lunch is COP 12,000 to 22,000')
    expect(html).toContain('<span>CostThere</span></a>')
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
    expect(html).toContain('Sources checked September 2026')
    const pickerAt = html.indexOf('id="place-picker"')
    const guideAt = html.indexOf('class="guide"')
    const converterAt = html.indexOf('id="converter-root"')
    const sourcesAt = html.indexOf('aria-label="Sources"')
    expect(pickerAt).toBeGreaterThan(-1)
    expect(pickerAt).toBeLessThan(guideAt)
    expect(guideAt).toBeLessThan(converterAt)
    expect(sourcesAt).toBeGreaterThan(converterAt)
    expect(html.indexOf('class="sources"')).toBeGreaterThan(sourcesAt)
    expect(html.toLowerCase()).not.toContain('verified')
    expect(html).not.toContain('?currency')
    expect(html).not.toContain('id="root"')
    expect(html).toContain('href="/colombia/cartagena"')
    expect(html).toContain('id="converter-root"')
    expect(html).toContain('data-currency="COP"')
    expect(html).toContain('data-place="bogota"')
    expect(html).not.toContain('noindex')
    expect(html).toContain('src="/assets/place.js"')
    expect(html).toContain('https://static.cloudflareinsights.com/beacon.min.js')
    expect(html).toContain('98b8445304d143d4847d072365423f3a')
  })

  it('lists each country hub and place once in the sitemap, with no currency variant', () => {
    const xml = renderSitemap(catalogue, 'https://trip-money.up.railway.app')
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
    expect(locs).toHaveLength(catalogue.countries.length + catalogue.places.length + 1)
    expect(locs).toContain('https://trip-money.up.railway.app/')
    expect(locs).toContain('https://trip-money.up.railway.app/colombia')
    expect(locs).toContain('https://trip-money.up.railway.app/peru')
    expect(locs).toContain('https://trip-money.up.railway.app/peru/salkantay')
    expect(locs.some((loc) => loc.includes('?'))).toBe(false)
    expect(xml.toLowerCase()).not.toContain('gbp')
    expect(locs.some((loc) => new URL(loc).pathname === '/trip')).toBe(false)
  })

  it('marks the trip shell noindex and rewrites hubs and /trip before the landing page', () => {
    const shell = tripShellHtml('<html><head><title>Trip Money</title></head><body></body></html>')
    expect(shell).toContain('name="robots" content="noindex"')
    expect(shell.indexOf('name="robots"')).toBeLessThan(shell.indexOf('<title>'))
    expect(() => tripShellHtml(shell)).toThrow(/robots/)

    const rewrites = serveRewrites()
    const trip = rewrites.find((rule) => rule.source === '/trip')
    const home = rewrites.find((rule) => rule.source === '/')
    expect(trip).toEqual({ source: '/trip', destination: '/trip/index.html' })
    expect(home).toEqual({ source: '/', destination: '/home.html' })
    expect(rewrites.indexOf(trip)).toBeLessThan(rewrites.indexOf(home))
    expect(rewrites.some((rule) => String(rule.source).includes(':country'))).toBe(false)
    for (const country of loadCatalogue(root).countries) {
      const hub = rewrites.find((rule) => rule.source === `/${country.slug}`)
      expect(hub).toEqual({ source: `/${country.slug}`, destination: '/index.html' })
      expect(rewrites.indexOf(hub)).toBeLessThan(rewrites.indexOf(trip))
    }

    const missing = renderNotFound({ stylesheetHref: '/assets/index.css' })
    expect(missing).toContain('This page isn\'t here.')
    expect(missing).toContain('name="robots" content="noindex"')
    expect(missing).toContain('href="/"')
    expect(missing).not.toContain('Know what things')
  })
})

describe('home page', () => {
  const catalogue = loadCatalogue(root)
  const html = renderHomePage({
    catalogue,
    stylesheetHref: '/assets/index.css',
    siteUrl: 'https://costthere.com',
  })

  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('explains the guides, links every place, and prerenders dollars', () => {
    expect(html).toContain('Know what things <span class="home-hero-accent">cost</span> before you get <span class="home-hero-accent">there.</span>')
    expect(html).toContain('Coffee')
    expect(html).toContain('Paris')
    expect(html).toContain('Bogotá')
    expect(html).toContain('COP 9,200')
    expect(html).toContain('draw roughly the right amount of cash')
    expect(html).toContain('Add your dates and the cities you\'re visiting')
    expect(html).toContain('Send one link and everyone on the trip sees the same cities')
    expect(html).toContain('verifying the figures')
    expect(html).toContain('id="saved-trip"')
    expect(html).toContain('src="/src/home-trip.ts"')
    expect(html).toContain('Pick a country to get started')
    expect(html).toContain('id="home-country-menu"')
    expect(html).toContain('href="/colombia" role="option"')
    expect(html).toContain('href="/peru" role="option"')
    expect(html).toContain('home-country-option--japan')
    expect(html).toContain('home-country-option--france')
    expect(html).toContain('Coming soon')
    expect(html).not.toContain('href="/japan"')
    expect(html).not.toContain('href="/france"')
    expect(html).not.toContain('Plan the whole trip')
    expect(html).toContain('COP 81,000 to 206,000')
    expect(html).toContain('Two local beers')
    expect(html).toContain('A day in')
    expect(html).toContain('id="home-city-menu"')
    expect(html).toContain('aria-haspopup="listbox"')

    const menu = html.slice(html.indexOf('id="home-city-menu"'), html.indexOf('See the Cartagena guide'))
    const colombia = placesForCountry('colombia')
    const peru = placesForCountry('peru')
    for (const stop of colombia) {
      expect(menu).toContain(`href="/colombia/${stop.id}"`)
      expect(menu).toContain(`>${stop.name}</a>`)
    }
    for (const stop of peru) {
      expect(menu).toContain(`href="/peru/${stop.id}"`)
      expect(menu).toContain(`>${stop.name}</a>`)
    }
    expect(menu.indexOf('Bogotá')).toBeLessThan(menu.indexOf('Lima'))
    expect(menu.indexOf('Medellín')).toBeLessThan(menu.indexOf('Palomino'))
    expect(menu.indexOf('Arequipa')).toBeLessThan(menu.indexOf('Cusco'))
    expect(menu).toContain('aria-selected="true">Cartagena</a>')
    expect(html).toContain('class="home-menu-trigger"')
    expect(html).toContain('href="/trip">My Trips</a>')
    expect(html).toContain('href="/colombia">Colombia prices</a>')
    expect(html).toContain('href="/peru">Peru prices</a>')
    expect(html).toContain('<h3><a href="/colombia">Colombia</a></h3>')
    expect(html).toContain('<h3><a href="/peru">Peru</a></h3>')
    expect(html).not.toContain('Colombia</a>, in pesos')
    expect(html).not.toContain('Peru</a>, in soles')
    expect(html).not.toContain('Pick a country to start')
    expect(html.indexOf('Works offline')).toBeLessThan(html.indexOf('A day in'))
    expect(html).toContain('Eat in Getsemaní')
    expect(html).toContain('href="/colombia"')
    expect(html).toContain('href="/peru"')
    expect(html).toContain('href="/colombia/cartagena"')
    expect(html).toContain('>dollars</span>')
    expect(html.match(/<span data-home-currency>/g)).toHaveLength(2)

    for (const country of ['colombia', 'peru'] as const) {
      for (const stop of placesForCountry(country)) {
        expect(html).toContain(`href="/${country}/${stop.id}"`)
      }
    }

    const currencyScript = html.match(/<script id="home-currency">([\s\S]*?)<\/script>/)?.[1] ?? ''
    expect(currencyScript).toContain(HOME_CURRENCY_KEY)
    expect(currencyScript).not.toMatch(/https?:|fetch\(|XMLHttpRequest/)
    for (const currency of ['USD', 'GBP', 'EUR', 'CAD', 'AUD'] as const) {
      expect(currencyScript).toContain(homeCurrencyName(currency))
    }
  })

  it('lists a published country and place that are not on any handwritten landing list', () => {
    const page = renderHomePage({
      catalogue: {
        countries: [
          {
            slug: 'japan',
            name: 'Japan',
            iso: 'JP',
            currency: 'JPY',
            currencyName: 'Japanese yen',
            symbol: '¥',
            minorUnits: 0,
            timezone: 'Asia/Tokyo',
          },
          ...catalogue.countries,
        ],
        places: [
          ...catalogue.places,
          { slug: 'santa-marta', name: 'Santa Marta', countrySlug: 'colombia' },
          { slug: 'tokyo', name: 'Tokyo', countrySlug: 'japan' },
        ],
      },
      stylesheetHref: '/assets/index.css',
      siteUrl: 'https://costthere.com',
    })

    expect(page).toContain('href="/colombia/santa-marta">Santa Marta</a>')
    expect(page).toContain('href="/japan">Japan prices</a>')
    expect(page).toContain('href="/japan/tokyo">Tokyo</a>')
    expect(page).toContain('<h3><a href="/japan">Japan</a></h3>')

    const colombiaPrices = page.indexOf('href="/colombia">Colombia prices</a>')
    const japanPrices = page.indexOf('href="/japan">Japan prices</a>')
    const peruPrices = page.indexOf('href="/peru">Peru prices</a>')
    expect(colombiaPrices).toBeGreaterThan(-1)
    expect(colombiaPrices).toBeLessThan(japanPrices)
    expect(japanPrices).toBeLessThan(peruPrices)

    const picker = page.slice(page.indexOf('id="home-country-menu"'), page.indexOf('id="saved-trip"'))
    expect(picker).toContain('home-country-option--japan')
    expect(picker).toContain('Coming soon')
    expect(picker).not.toContain('href="/japan"')
    expect(picker).toContain('href="/colombia" role="option"')
    expect(picker).toContain('href="/peru" role="option"')
  })

  it('gives each price cloud a local amount and a slot for the home currency', () => {
    expect(html).toContain('data-cloud-amount="4" data-cloud-currency="EUR"')
    expect(html).toContain('data-cloud-amount="9200" data-cloud-currency="COP"')
    expect(html).toContain('data-cloud-amount="8" data-cloud-currency="PEN"')
    expect(html).toContain('data-cloud-amount="15000" data-cloud-currency="COP"')
    expect(html).toContain('data-cloud-amount="45000" data-cloud-currency="VND"')
    expect(html).toContain('data-cloud-amount="180" data-cloud-currency="JPY"')
    expect(html).toContain('class="price-cloud-local">€4</span>')
    expect(html).toContain('class="price-cloud-local">COP 9,200</span>')
    expect(html.match(/class="price-cloud-home"/g)).toHaveLength(6)
  })

  it('swaps the prerendered dollars for the saved or local home currency', () => {
    expect(shownCurrency(html, 'en-US')).toEqual(['dollars', 'dollars'])
    expect(shownCurrency(html, 'en-GB')).toEqual(['pounds', 'pounds'])
    expect(shownCurrency(html, 'en-US', 'GBP')).toEqual(['pounds', 'pounds'])
    expect(shownCurrency(html, 'fr-FR')).toEqual(['euros', 'euros'])
    expect(shownCurrency(html, 'en-CA')).toEqual(['Canadian dollars', 'Canadian dollars'])
    expect(shownCurrency(html, 'en-AU')).toEqual(['Australian dollars', 'Australian dollars'])
    expect(shownCurrency(html, 'en-GB', 'COP')).toEqual(['pounds', 'pounds'])
  })
})

function shownCurrency(html: string, locale: string, saved?: string) {
  localStorage.clear()
  vi.restoreAllMocks()
  vi.spyOn(window.navigator, 'language', 'get').mockReturnValue(locale)
  if (saved) localStorage.setItem(HOME_CURRENCY_KEY, saved)
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML
  const script = document.getElementById('home-currency')?.textContent ?? ''
  document.getElementById('home-currency')?.remove()
  // The landing script is the same rule as readHomeCurrency, run before paint.
  // eslint-disable-next-line no-eval
  eval(script)
  const shown = [...document.querySelectorAll('[data-home-currency]')].map((node) => node.textContent)
  expect(homeCurrencyName(readHomeCurrency(localStorage, locale))).toBe(shown[0])
  return shown
}
