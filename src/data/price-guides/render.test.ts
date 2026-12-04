import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HOME_CURRENCY_KEY, homeCurrencyName, readHomeCurrency } from '../../features/converter/home-currency'
import { placesForCountry } from '../catalogue'
import { CITY_ITEM_IDS, TREK_ITEM_IDS } from './types'
import {
  CITY_ITEM_IDS as SCRIPT_CITY_IDS,
  buildUsdRates,
  countryShellHtml,
  loadCatalogue,
  loadReferenceRates,
  renderHomePage,
  renderNotFound,
  renderPlacePage,
  renderSitemap,
  serveRewrites,
  siteExpenseIndex,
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
    expect(catalogue.places).toHaveLength(24)

    const cartagena = catalogue.places.find((place) => place.slug === 'cartagena')
    if (!cartagena) throw new Error('Cartagena missing from catalogue')
    const rewrite = (items: typeof cartagena.items) =>
      validateCatalogue({
        ...catalogue,
        places: catalogue.places.map((place) => (place.slug === 'cartagena' ? { ...place, items } : place)),
      })
    const beer = cartagena.items.find((item) => item.id === 'beer')
    const dinner = cartagena.items.find((item) => item.id === 'dinner')
    if (!beer || !dinner || !('bands' in beer) || !beer.bands || !('bands' in dinner) || !dinner.bands) {
      throw new Error('Cartagena beer and dinner should be banded')
    }

    expect(() =>
      rewrite(cartagena.items.map((item) => (item.id === 'beer' ? { ...beer, bands: [beer.bands[0]] } : item))),
    ).toThrow('colombia/cartagena beer has one band')
    expect(() =>
      rewrite(
        cartagena.items.map((item) =>
          item.id === 'dinner' ? { ...dinner, bands: dinner.bands.filter((band) => band.name !== 'mid-range') } : item,
        ),
      ),
    ).toThrow('colombia/cartagena dinner has bands without mid-range')
    expect(() =>
      rewrite(
        cartagena.items.map((item) =>
          item.id === 'beer' ? { ...beer, low: 3500, high: 18000, context: 'A summary that should not be published.' } : item,
        ),
      ),
    ).toThrow('colombia/cartagena beer has a range beside its bands')
  })









  it('keeps the place column at 28rem below 64rem and 60rem from 64rem', () => {
    const css = readFileSync('src/index.css', 'utf8')
    const shell = css.match(/\.app-shell \{[^}]+\}/)?.[0] ?? ''
    expect(shell).toContain('width: min(28rem, 100%)')
    const wide = css.match(/@media \(min-width: 64rem\) \{\s*\.guide-column \{[^}]+\}/)?.[0] ?? ''
    expect(wide).toContain('width: min(60rem, 100%)')
    expect(wide).not.toContain('40rem')
    expect(css).not.toMatch(/\.app-shell[^{]*\{[^}]*60rem/)
  })




  it('states the country average for coffee, lunch, beer, and dinner in local currency', () => {
    if (!bogota || !colombia) throw new Error('Bogotá missing from catalogue')
    const html = renderPublished(bogota)
    const body = html.slice(html.indexOf('<body>'))
    const lede = "Bogotá is manageable if lunch stays a workers’ set menu and you cross town on TransMilenio. The jump is a tasting menu at the top restaurants, or a ride-hail hop instead of the bus."
    expect(bogota.answer).toBe(lede)

    expect(html).toContain('<title>Bogotá, Colombia Prices 2026: Food, Drink &amp; Taxis | CostThere</title>')
    expect(html).toContain(
      '<meta name="description" content="Bogotá is 23% above our Colombia average. Coffee 7,000–18,000, lunch 12,000–22,000, beer 8,000–15,000, dinner 30,000–80,000, short taxi 15,000–35,000." />',
    )
    expect(html).toContain(`"description":"${lede}"`)
    expect(region(body, 'Comparison')).toContain(
      'The country average is COP 10,579 for coffee, COP 18,625 for lunch, COP 9,500 for beer, and COP 41,688 for dinner.',
    )
    expect(body.indexOf(lede)).toBeLessThan(body.indexOf('aria-label="Comparison"'))
    expect(body.indexOf('aria-label="Comparison"')).toBeLessThan(body.indexOf('id="place-picker"'))
    expect(body.indexOf('id="place-picker"')).toBeLessThan(body.indexOf('class="guide"'))

    const lima = catalogue.places.find((place) => place.slug === 'lima')
    if (!lima) throw new Error('Lima missing from catalogue')
    expect(region(renderPublished(lima), 'Comparison')).toContain(
      'The country average is S/ 11.18 for coffee,',
    )
  })

  it('names the cheapest city, and links to it only from a dearer city', () => {
    const salento = catalogue.places.find((place) => place.slug === 'salento')
    const minca = catalogue.places.find((place) => place.slug === 'minca')
    const palomino = catalogue.places.find((place) => place.slug === 'palomino')
    const arequipa = catalogue.places.find((place) => place.slug === 'arequipa')
    const huacachina = catalogue.places.find((place) => place.slug === 'huacachina')
    const lima = catalogue.places.find((place) => place.slug === 'lima')
    if (!bogota || !salento || !minca || !palomino || !arequipa || !huacachina || !lima) {
      throw new Error('Cheapest city fixture missing from catalogue')
    }

    const mincaComparison = region(renderPublished(minca), 'Comparison')
    expect(mincaComparison).toContain('Minca is the cheapest city.')
    expect(mincaComparison).not.toContain('href="/colombia/minca"')

    const salentoComparison = region(renderPublished(salento), 'Comparison')
    expect(salentoComparison).toContain('<a href="/colombia/minca">Minca</a> is the cheapest city.')
    expect(salentoComparison).not.toContain('Salento is the cheapest city.')

    const bogotaComparison = region(renderPublished(bogota), 'Comparison')
    expect(bogotaComparison).toContain('<a href="/colombia/minca">Minca</a> is the cheapest city.')
    expect(bogotaComparison).not.toContain('href="/colombia/bogota"')

    const palominoComparison = region(renderPublished(palomino), 'Comparison')
    expect(palominoComparison).toContain('<a href="/colombia/minca">Minca</a> is the cheapest city.')
    expect(palominoComparison).not.toContain('Palomino is the cheapest city.')

    const huacachinaComparison = region(renderPublished(huacachina), 'Comparison')
    expect(huacachinaComparison).toContain('Huacachina is the cheapest city.')
    expect(huacachinaComparison).not.toContain('href="/peru/huacachina"')

    expect(region(renderPublished(arequipa), 'Comparison')).toContain(
      '<a href="/peru/huacachina">Huacachina</a> is the cheapest city.',
    )
    expect(region(renderPublished(lima), 'Comparison')).toContain(
      '<a href="/peru/huacachina">Huacachina</a> is the cheapest city.',
    )
  })

  it('links every city tied for cheapest by site rank, and not the page itself', () => {
    if (!bogota) throw new Error('Bogotá missing from catalogue')
    const priced = (id: string, amount: number) => ({
      id,
      label: id,
      low: amount,
      high: amount,
      context: 'Fixture range for the comparison.',
    })
    const city = (slug: string, name: string, amounts: [number, number, number, number]) => ({
      ...bogota,
      groups: undefined,
      slug,
      name,
      kind: 'city' as const,
      countrySlug: 'colombia',
      items: (['coffee', 'lunch', 'beer', 'dinner'] as const).map((id, index) => priced(id, amounts[index])),
    })
    const alpha = city('alpha', 'Alpha', [1, 2, 3, 4])
    const beta = city('beta', 'Beta', [1, 2, 3, 4])
    const gamma = city('gamma', 'Gamma', [10, 10, 10, 10])
    const cities = [alpha, beta, gamma]

    const alphaComparison = region(renderPublished(alpha, { cities }), 'Comparison')
    expect(alphaComparison).toContain('Alpha and <a href="/colombia/beta">Beta</a> are the cheapest cities.')
    expect(alphaComparison).not.toContain('href="/colombia/alpha"')

    const betaComparison = region(renderPublished(beta, { cities }), 'Comparison')
    expect(betaComparison).toContain('<a href="/colombia/alpha">Alpha</a> and Beta are the cheapest cities.')
    expect(betaComparison).not.toContain('href="/colombia/beta"')

    const gammaComparison = region(renderPublished(gamma, { cities }), 'Comparison')
    expect(gammaComparison).toContain(
      '<a href="/colombia/alpha">Alpha</a> and <a href="/colombia/beta">Beta</a> are the cheapest cities.',
    )
    expect(gammaComparison).not.toContain('href="/colombia/gamma"')
  })

  it('leaves a trek out of the comparison', () => {
    const salkantay = catalogue.places.find((place) => place.slug === 'salkantay')
    if (!salkantay || !bogota) throw new Error('Salkantay missing from catalogue')
    const html = renderPublished(salkantay)
    expect(html).not.toContain('aria-label="Comparison"')
    expect(html).not.toContain('the cheapest city')

    const priced = (id: string, amount: number) => ({
      id,
      label: id,
      low: amount,
      high: amount,
      context: 'Fixture range for the comparison.',
    })
    const items = (amount: number) =>
      (['coffee', 'lunch', 'beer', 'dinner'] as const).map((id) => priced(id, amount))
    const trek = {
      ...salkantay,
      slug: 'cheap-trek',
      name: 'Cheap Trek',
      kind: 'trek' as const,
      countrySlug: 'colombia',
      items: items(1),
    }
    const dearer = {
      ...bogota,
      groups: undefined,
      slug: 'dearer',
      name: 'Dearer',
      kind: 'city' as const,
      countrySlug: 'colombia',
      items: items(10),
    }
    const comparison = region(renderPublished(dearer, { cities: [trek, dearer] }), 'Comparison')
    expect(comparison).toContain('Dearer is the cheapest city.')
    expect(comparison).not.toContain('Cheap Trek')
  })

  it('gives every place page the same orientation', () => {
    if (!bogota) throw new Error('Bogotá missing from catalogue')
    const sentence = (place: string, currencyName: string) =>
      `Use this page to judge a price in ${place}. The guide is a typical range in ${currencyName}, and the converter puts an amount into your home currency.`

    const bogotaHtml = renderPublished(bogota)
    const bogotaBody = bogotaHtml.slice(bogotaHtml.indexOf('<body>'))
    const bogotaOrientation = sentence('Bogotá', 'Colombian peso')
    expect(bogotaBody).toContain(bogotaOrientation)
    expect(bogotaBody.indexOf('aria-label="Comparison"')).toBeLessThan(bogotaBody.indexOf(bogotaOrientation))
    expect(bogotaBody.indexOf(bogotaOrientation)).toBeLessThan(bogotaBody.indexOf('id="place-picker"'))

    const cartagena = catalogue.places.find((place) => place.slug === 'cartagena')
    if (!cartagena) throw new Error('Cartagena missing from catalogue')
    const cartagenaOrientation = sentence('Cartagena', 'Colombian peso')
    expect(renderPublished(cartagena)).toContain(cartagenaOrientation)
    expect(cartagenaOrientation.replace('Cartagena', 'Bogotá')).toBe(bogotaOrientation)

    const salkantay = catalogue.places.find((place) => place.slug === 'salkantay')
    if (!salkantay?.answer) throw new Error('Salkantay missing from catalogue')
    const salkantayHtml = renderPublished(salkantay)
    const salkantayBody = salkantayHtml.slice(salkantayHtml.indexOf('<body>'))
    const salkantayOrientation = sentence('Salkantay Trek', 'Peruvian sol')
    expect(salkantayBody).toContain(salkantayOrientation)
    expect(salkantayBody.indexOf(salkantay.answer)).toBeLessThan(salkantayBody.indexOf(salkantayOrientation))
    expect(salkantayBody.indexOf(salkantayOrientation)).toBeLessThan(salkantayBody.indexOf('id="place-picker"'))
  })

  it('shows a brief between the comparison and the orientation when the place has one', () => {
    if (!bogota) throw new Error('Bogotá missing from catalogue')
    const medellin = catalogue.places.find((place) => place.slug === 'medellin')
    const cartagena = catalogue.places.find((place) => place.slug === 'cartagena')
    if (!cartagena?.brief) throw new Error('Cartagena missing a brief from the catalogue')
    if (!medellin) throw new Error('Medellín missing from catalogue')
    expect(medellin.brief).toBeUndefined()
    expect(renderPublished(medellin)).not.toContain('aria-label="Brief"')
    expect(bogota.brief).toContain('1,266,863 international visitors')

    const cartagenaBody = renderPublished(cartagena).slice(renderPublished(cartagena).indexOf('<body>'))
    expect(region(cartagenaBody, 'Brief')).toContain('5.5 million passengers')
    expect(region(cartagenaBody, 'Brief')).toContain('main cruise port')
    expect(cartagenaBody.indexOf('aria-label="Comparison"')).toBeLessThan(cartagenaBody.indexOf('aria-label="Brief"'))
    expect(cartagenaBody.indexOf('aria-label="Brief"')).toBeLessThan(
      cartagenaBody.indexOf('Use this page to judge a price in Cartagena.'),
    )

    const brief = 'A fixture brief sits on this place.'
    const html = renderPublished({ ...bogota, answer: undefined, brief })
    const body = html.slice(html.indexOf('<body>'))
    const lede = 'Typical prices in Bogotá, Colombia, sources checked November 2026.'
    expect(region(body, 'Brief')).toContain(brief)
    expect(body.indexOf(lede)).toBeLessThan(body.indexOf('aria-label="Comparison"'))
    expect(body.indexOf('aria-label="Comparison"')).toBeLessThan(body.indexOf('aria-label="Brief"'))
    expect(body.indexOf('aria-label="Brief"')).toBeLessThan(body.indexOf('Use this page to judge a price in Bogotá.'))
    expect(body.indexOf('Use this page to judge a price in Bogotá.')).toBeLessThan(body.indexOf('id="place-picker"'))
    expect(body.indexOf('id="place-picker"')).toBeLessThan(body.indexOf('class="guide"'))
    expect(body.indexOf('class="guide"')).toBeLessThan(body.indexOf('id="converter-root"'))
  })

  it('lists each country hub and place once in the sitemap, with no currency variant', () => {
    const xml = renderSitemap(catalogue, 'https://trip-money.up.railway.app')
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
    expect(locs).toHaveLength(catalogue.countries.length + catalogue.places.length + 2)
    expect(locs).toContain('https://trip-money.up.railway.app/')
    expect(locs).toContain('https://trip-money.up.railway.app/privacy')
    expect(locs).toContain('https://trip-money.up.railway.app/colombia')
    expect(locs).toContain('https://trip-money.up.railway.app/peru')
    expect(locs).toContain('https://trip-money.up.railway.app/peru/salkantay')
    expect(locs.some((loc) => loc.includes('?'))).toBe(false)
    expect(xml.toLowerCase()).not.toContain('gbp')
    expect(locs.some((loc) => new URL(loc).pathname === '/trip')).toBe(false)
  })

  it('gives each country hub its own title, description and canonical', () => {
    const shellHtml = readFileSync('index.html', 'utf8')
    const places = catalogue.places.filter((place) => place.countrySlug === 'colombia')
    if (!colombia) throw new Error('Colombia missing')
    const hub = countryShellHtml(shellHtml, { country: colombia, places, siteUrl: 'https://costthere.com' })
    expect(hub).toContain('<title>Colombia Prices 2026: Food, Drink &amp; Taxis in 8 Places | CostThere</title>')
    expect(hub).toContain(
      '<meta name="description" content="Colombia is 23% below our overall average. Averages: coffee 10,600, lunch 18,600, beer 9,500, dinner 41,700. Price guides for Bogotá, Cali, Cartagena and more." />',
    )
    expect(hub).toContain('<link rel="canonical" href="https://costthere.com/colombia" />')
    expect(hub.match(/<title>/g)).toHaveLength(1)
    expect(hub.match(/name="description"/g)).toHaveLength(1)
    expect(hub).not.toContain('<div id="root"></div>')
    expect(hub).toContain('<h1 class="place-title">Prices in Colombia</h1>')
    expect(hub).toContain('Colombia uses the Colombian peso (COP).')
    for (const place of places) expect(hub).toContain(`<a href="/colombia/${place.slug}">`)
    expect(hub).toContain('Averaged across 8 Colombia price guides, a meal out costs about COP\u00a018,600 (US$5.90) for a casual lunch')
    expect(hub).toContain('<h2 id="country-prices-heading">Food and drink prices in Colombia</h2>')
    expect(hub).toContain('<h2 id="country-compare-heading">Cheapest to most expensive places in Colombia</h2>')
    expect(hub).toContain('Dollars at the mid-market rate of 27 Oct 2026.')
    expect(hub).toContain('<script type="application/json" id="usd-rates">{"date":"2026-10-27","rates":{"USD":1,"COP":3154.42,')
    expect(hub).not.toContain('country-ski-heading')
    expect(hub).toContain('"@type":"BreadcrumbList"')
    expect(hub).toContain('"url":"https://costthere.com/colombia/medellin"')
  })

  it('prints the hub in the day’s dollars, and names the date of the rate it used', () => {
    const shellHtml = readFileSync('index.html', 'utf8')
    const places = catalogue.places.filter((place) => place.countrySlug === 'colombia')
    if (!colombia) throw new Error('Colombia missing')
    const usdRates = { date: '2026-12-04', rates: { USD: 1, COP: 4000, PEN: 3.7, JPY: 150 } }
    const hub = countryShellHtml(shellHtml, { country: colombia, places, siteUrl: 'https://costthere.com', usdRates })
    expect(hub).toContain('a meal out costs about COP\u00a018,600 (US$4.66) for a casual lunch')
    expect(hub).toContain('Dollars at the mid-market rate of 4 Dec 2026.')
    expect(hub).toContain('{"date":"2026-12-04","rates":{"USD":1,"COP":4000,"PEN":3.7,"JPY":150}}')
  })

  it('builds on the fallback rates, with a warning, when the day’s rates cannot be fetched', async () => {
    const warn = vi.fn()
    const fetchFn = vi.fn(async () => {
      throw new Error('getaddrinfo ENOTFOUND')
    })
    const usdRates = await buildUsdRates(root, catalogue, { fetchFn, warn })
    expect(usdRates.date).toBe('2026-10-27')
    expect(usdRates.rates.COP).toBe(3154.42)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Using the fallback rates of 2026-10-27'))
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
    expect(rewrites.find((rule) => rule.source === '/trip/new')).toEqual({ source: '/trip/new', destination: '/trip/index.html' })
    expect(rewrites.some((rule) => String(rule.source).includes(':country'))).toBe(false)
    for (const country of loadCatalogue(root).countries) {
      const hub = rewrites.find((rule) => rule.source === `/${country.slug}`)
      expect(hub).toEqual({ source: `/${country.slug}`, destination: `/${country.slug}/index.html` })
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

  it('gives crawlers and link previews the site name and an Open Graph card', () => {
    expect(html).toContain('<meta property="og:url" content="https://costthere.com/" />')
    expect(html).toContain('<meta property="og:site_name" content="CostThere" />')
    const json = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1]
    const types = JSON.parse(json ?? '{}')['@graph']?.map((node: { '@type': string }) => node['@type'])
    expect(types).toEqual(['Organization', 'WebSite'])
  })

  it('explains the guides, links every place, and prerenders dollars', () => {
    expect(html).toContain('Know what things <span class="home-hero-accent">cost</span> before you get <span class="home-hero-accent">there.</span>')
    expect(html).toContain('Coffee')
    expect(html).toContain('Paris')
    expect(html).toContain('Bogotá')
    expect(html).toContain('COP 8,700')
    expect(html).toContain('draw roughly the right amount of cash')
    expect(html).toContain('Add your dates and the cities you\'re visiting')
    expect(html).toContain('One total across every stop, so you can save for the parts that matter most')
    expect(html).toContain('verifying the figures')
    expect(html).toContain('id="saved-trip"')
    expect(html).toContain('src="/src/home-trip.ts"')
    expect(html).toContain('Pick a country to get started')
    expect(html).toContain('id="home-country-menu"')
    expect(html).toContain('href="/colombia" role="option"')
    expect(html).toContain('href="/japan" role="option"')
    expect(html).toContain('href="/peru" role="option"')
    expect(html).toContain('home-country-option--japan')
    expect(html).toContain('home-country-option--france')
    expect(html).toContain('Coming soon')
    expect(html).not.toContain('href="/france"')
    expect(html).not.toContain('Plan the whole trip')
    expect(html).toContain('COP 113,250 to 169,300')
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
    expect(html).toContain('href="/japan">Japan prices</a>')
    expect(html).toContain('href="/peru">Peru prices</a>')
    expect(html).toContain('href="/privacy">Privacy and cookies</a>')
    expect(html).toContain('<h3><a href="/colombia">Colombia</a></h3>')
    expect(html).toContain('<h3><a href="/japan">Japan</a></h3>')
    expect(html).toContain('<h3><a href="/peru">Peru</a></h3>')
    expect(html).not.toContain('Colombia</a>, in pesos')
    expect(html).not.toContain('Peru</a>, in soles')
    expect(html).not.toContain('Pick a country to start')
    expect(html.indexOf('Works offline')).toBeLessThan(html.indexOf('A day in'))
    expect(html).toContain('This day is priced from the mid-range, including lunch inside the walls. <a href="/colombia/cartagena">See the Cartagena guide</a>')
    expect(html).not.toContain('Eat in Getsemaní')
    expect(html).toContain('href="/colombia"')
    expect(html).toContain('href="/peru"')
    expect(html).toContain('href="/colombia/cartagena"')
    expect(html).toContain('>dollars</span>')
    expect(html.match(/<span data-home-currency>/g)).toHaveLength(2)

    for (const country of ['colombia', 'japan', 'peru'] as const) {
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
            slug: 'vietnam',
            name: 'Vietnam',
            iso: 'VN',
            currency: 'VND',
            currencyName: 'Vietnamese dong',
            symbol: '₫',
            minorUnits: 0,
            timezone: 'Asia/Ho_Chi_Minh',
          },
          ...catalogue.countries,
        ],
        places: [
          ...catalogue.places,
          { slug: 'barranquilla', name: 'Barranquilla', countrySlug: 'colombia' },
          { slug: 'hanoi', name: 'Hanoi', countrySlug: 'vietnam' },
        ],
      },
      stylesheetHref: '/assets/index.css',
      siteUrl: 'https://costthere.com',
    })

    expect(page).toContain('href="/colombia/barranquilla">Barranquilla</a>')
    expect(page).toContain('href="/vietnam">Vietnam prices</a>')
    expect(page).toContain('href="/vietnam/hanoi">Hanoi</a>')
    expect(page).toContain('<h3><a href="/vietnam">Vietnam</a></h3>')

    const colombiaPrices = page.indexOf('href="/colombia">Colombia prices</a>')
    const peruPrices = page.indexOf('href="/peru">Peru prices</a>')
    const vietnamPrices = page.indexOf('href="/vietnam">Vietnam prices</a>')
    expect(colombiaPrices).toBeGreaterThan(-1)
    expect(colombiaPrices).toBeLessThan(peruPrices)
    expect(peruPrices).toBeLessThan(vietnamPrices)

    const picker = page.slice(page.indexOf('id="home-country-menu"'), page.indexOf('id="saved-trip"'))
    expect(picker).toContain('home-country-option--japan')
    expect(picker).toContain('href="/japan" role="option"')
    expect(picker).toContain('Coming soon')
    expect(picker).not.toContain('href="/vietnam"')
    expect(picker).toContain('href="/colombia" role="option"')
    expect(picker).toContain('href="/peru" role="option"')
  })

  it('gives each price cloud a local amount and a slot for the home currency', () => {
    expect(html).toContain('data-cloud-amount="4" data-cloud-currency="EUR"')
    expect(html).toContain('data-cloud-amount="8700" data-cloud-currency="COP"')
    expect(html).toContain('data-cloud-amount="8" data-cloud-currency="PEN"')
    expect(html).toContain('data-cloud-amount="15000" data-cloud-currency="COP"')
    expect(html).toContain('data-cloud-amount="45000" data-cloud-currency="VND"')
    expect(html).toContain('data-cloud-amount="180" data-cloud-currency="JPY"')
    expect(html).toContain('class="price-cloud-local">€4</span>')
    expect(html).toContain('class="price-cloud-local">COP 8,700</span>')
    expect(html.match(/class="price-cloud-home"/g)).toHaveLength(6)
    expect(html).toContain('src="/coffee.png"')
    expect(html).toContain('src="/beer.png"')
    expect(html).toContain('src="/taxi.png"')
    expect(html).toContain('🍜')
    expect(html).toContain('🍙')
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

function renderPublished(
  place: { slug: string; countrySlug: string },
  extras: Record<string, unknown> = {},
) {
  const catalogue = loadCatalogue(root)
  const country = catalogue.countries.find((item) => item.slug === place.countrySlug)
  if (!country) throw new Error(`${place.countrySlug} missing from catalogue`)
  const siblings = catalogue.places.filter(
    (item) => item.countrySlug === place.countrySlug && item.slug !== place.slug,
  )
  // Fixture cities stand in for the country's places in the site rank too.
  const cities = extras.cities as typeof catalogue.places | undefined
  const ranking = cities
    ? siteExpenseIndex(
        { ...catalogue, places: [...catalogue.places.filter((item) => item.countrySlug !== place.countrySlug), ...cities] },
        loadReferenceRates(root),
      )
    : undefined
  return renderPlacePage({
    place,
    country,
    siblings,
    ranking,
    siteUrl: 'https://costthere.com',
    stylesheetHref: '/assets/index.css',
    converterTags: '<script type="module" src="/assets/place.js"></script>',
    ...extras,
  })
}

function region(html: string, name: string) {
  const start = html.indexOf(`aria-label="${name}"`)
  expect(start).toBeGreaterThan(-1)
  const end = html.indexOf('</section>', start)
  expect(end).toBeGreaterThan(start)
  return html.slice(start, end)
}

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
