import { readFileSync } from 'node:fs'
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

  it('answers a Cartagena cost search in pesos and dates the check to October 2026', () => {
    const cartagena = catalogue.places.find((place) => place.slug === 'cartagena')
    if (!cartagena || !colombia) throw new Error('Cartagena missing from catalogue')
    const siblings = catalogue.places.filter(
      (place) => place.countrySlug === 'colombia' && place.slug !== 'cartagena',
    )
    const html = renderPlacePage({
      place: cartagena,
      country: colombia,
      siblings,
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const answer =
      'Cartagena is the dearest city in Colombia for a tourist. The Walled City and Getsemaní charge more for the same plate than a neighbourhood table, and a tourist bar can charge several times a tienda beer. Day-to-day eating and getting around still cost tens of thousands of pesos rather than hundreds of thousands, so it is expensive by Colombian standards and cheap by Caribbean-resort ones.'

    expect(html).toContain('<title>Prices in Cartagena, Colombia (COP) | CostThere</title>')
    expect(html).toContain(answer)
    expect(html).toContain(`<meta name="description" content="${answer}" />`)
    expect(html).toContain(`"description":"${answer}"`)
    const body = html.slice(html.indexOf('<body>'))
    expect(body.indexOf(answer)).toBeLessThan(body.indexOf('aria-label="Comparison"'))
    expect(html).toContain(
      'Verified against Numbeo Cartagena prices, October 2026, Cartagena official bus fares, January 2026, Cost of food in Cartagena, Two Travel, How much is a beer in Cartagena, SpendSanity, How much is coffee in Cartagena, SpendSanity, Best restaurants in Cartagena, Cartagena Guide, Taxi prices in Cartagena, Cartagena Explorer, How much a trip to Cartagena costs, Blue Apple Beach, Cartagena tourism statistics, Road Genius, and Corpoturismo 2025 visitor balance, El Universal, sources checked October 2026.',
    )
    expect(html).not.toContain('Typical prices in Cartagena')
    expect(html).not.toContain('sources checked September 2026.')
    expect(html.toLowerCase()).not.toContain('live price')
    expect(html.toLowerCase()).not.toContain('will be charged')
  })

  it('answers a Palomino cost search in pesos and dates the check to October 2026', () => {
    const palomino = catalogue.places.find((place) => place.slug === 'palomino')
    if (!palomino || !colombia) throw new Error('Palomino missing from catalogue')
    const html = renderPlacePage({
      place: palomino,
      country: colombia,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const answer =
      'A set lunch in Palomino is COP 12,000 to 30,000 at a fonda or local restaurant. A beer from a beach vendor is COP 6,000, and a beachfront restaurant charges COP 10,000 to 15,000. Dinner is COP 16,000 to 20,000 from a street stand and COP 25,000 to 60,000 at a mid-range restaurant. The shared taxi to Santa Marta is COP 10,000 to 20,000.'

    expect(html).toContain('<title>Prices in Palomino, Colombia (COP) | CostThere</title>')
    expect(html).toContain(answer)
    expect(html).toContain(`<meta name="description" content="${answer}" />`)
    expect(html).toContain(`"description":"${answer}"`)
    expect(html).toContain(
      'Verified against Palomino Colombia guide, Colombia Move, Colombia Magico cost of living, June 2026, Palomino cost of living 2026, Aloha Palomino, Palomino food prices 2026, Aloha Palomino, and Makao Palomino drinks menu, sources checked October 2026.',
    )
    expect(html).not.toContain('Typical prices in Palomino')
    expect(html).not.toContain('sources checked September 2026.')
    expect(html.toLowerCase()).not.toContain('live price')
    expect(html.toLowerCase()).not.toContain('will be charged')
  })

  it('groups Palomino under Food and drink and Getting around', () => {
    const palomino = catalogue.places.find((place) => place.slug === 'palomino')
    if (!palomino || !colombia) throw new Error('Palomino missing from catalogue')
    const html = renderPlacePage({
      place: palomino,
      country: colombia,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const guide = html.slice(html.indexOf('Palomino price guide'), html.indexOf('id="converter-root"'))
    const food = guide.indexOf('Food and drink')
    const getting = guide.indexOf('Getting around')
    expect(food).toBeGreaterThan(-1)
    expect(getting).toBeGreaterThan(food)
    expect(guide).not.toContain('href=')

    let at = -1
    for (const label of [
      'Coffee',
      'Casual lunch',
      'Local beer',
      'Water / coconut',
      'Typical dinner',
      'Mototaxi in town',
      'Shared taxi to Santa Marta',
    ]) {
      const next = guide.indexOf(`>${label}<`)
      expect(next).toBeGreaterThan(at)
      at = next
    }
    expect(guide.indexOf('Food and drink')).toBeLessThan(guide.indexOf('>Coffee<'))
    expect(guide.indexOf('>Typical dinner<')).toBeLessThan(guide.indexOf('Getting around'))
    expect(guide.indexOf('Getting around')).toBeLessThan(guide.indexOf('>Mototaxi in town<'))
  })

  it('shows Palomino bands that stop at mid-range, one range where the price does not split, and one offer per band', () => {
    const palomino = catalogue.places.find((place) => place.slug === 'palomino')
    if (!palomino || !colombia) throw new Error('Palomino missing from catalogue')
    const html = renderPlacePage({
      place: palomino,
      country: colombia,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const guide = html.slice(html.indexOf('Palomino price guide'), html.indexOf('id="converter-root"'))
    const coffee = guide.slice(guide.indexOf('>Coffee<'), guide.indexOf('>Casual lunch<'))
    const lunch = guide.slice(guide.indexOf('>Casual lunch<'), guide.indexOf('>Local beer<'))
    const beer = guide.slice(guide.indexOf('>Local beer<'), guide.indexOf('>Water / coconut<'))
    const water = guide.slice(guide.indexOf('>Water / coconut<'), guide.indexOf('>Typical dinner<'))
    const dinner = guide.slice(guide.indexOf('>Typical dinner<'), guide.indexOf('>Mototaxi in town<'))
    const taxi = guide.slice(guide.indexOf('>Mototaxi in town<'), guide.indexOf('>Shared taxi to Santa Marta<'))
    const transit = guide.slice(guide.indexOf('>Shared taxi to Santa Marta<'))

    expect(beer.indexOf('>Budget<')).toBeLessThan(beer.indexOf('>Mid-range<'))
    expect(beer).toContain('COP 6,000')
    expect(beer).toContain('A beer from a vendor on the beach.')
    expect(beer).toContain('COP 10,000 to 15,000')
    expect(beer).toContain('A domestic or imported beer at a beachfront restaurant.')
    expect(beer.indexOf('>Mid-range<')).toBeLessThan(beer.indexOf('No luxury band for this item in Palomino'))
    expect(beer).not.toContain('>Luxury<')
    expect(beer).not.toContain('COP 5,000 to 12,000')
    const beerMissing = beer.slice(beer.indexOf('A domestic or imported beer at a beachfront restaurant.'))
    expect(beerMissing).not.toContain('COP')
    expect(beerMissing).not.toMatch(/<a[\s>]/)
    expect(beerMissing).not.toMatch(/<button/)

    expect(dinner.indexOf('>Budget<')).toBeLessThan(dinner.indexOf('>Mid-range<'))
    expect(dinner).toContain('COP 16,000 to 20,000')
    expect(dinner).toContain('A casual plate from a stand on the Troncal del Caribe.')
    expect(dinner).toContain('COP 25,000 to 60,000')
    expect(dinner).toContain('A main at a mid-range restaurant in town.')
    expect(dinner.indexOf('>Mid-range<')).toBeLessThan(dinner.indexOf('No luxury band for this item in Palomino'))
    expect(dinner).not.toContain('>Luxury<')
    expect(dinner).not.toContain('COP 16,000 to 60,000')
    const dinnerMissing = dinner.slice(dinner.indexOf('A main at a mid-range restaurant in town.'))
    expect(dinnerMissing).not.toContain('COP')
    expect(dinnerMissing).not.toMatch(/<a[\s>]/)
    expect(dinnerMissing).not.toMatch(/<button/)
    expect(dinner).not.toContain('COP 18,000 to 45,000')

    expect(water).toContain('COP 2,000 to 15,000')
    expect(water).toContain('Coconut water on the beach at the low end; a fresh juice or cold coconut at a street stall costs more.')
    expect(water).not.toContain('>Budget<')
    expect(water).not.toContain('>Mid-range<')
    expect(water).not.toContain('>Luxury<')

    expect(coffee).toContain('COP 3,000 to 12,000')
    expect(coffee).toContain('Simple tinto or guesthouse coffee at the low end; beach-strip cafés charge tourist prices.')
    expect(coffee).not.toContain('>Budget<')
    expect(lunch).toContain('COP 12,000 to 30,000')
    expect(lunch).toContain('A set lunch at a fonda or local restaurant: soup, a main, and a juice.')
    expect(lunch).not.toContain('>Budget<')
    expect(taxi).toContain('COP 2,000 to 5,000')
    expect(taxi).toContain('A short mototaxi hop in the village. Palomino is walkable if you are not laden.')
    expect(taxi).not.toContain('>Budget<')
    expect(transit).toContain('COP 10,000 to 20,000')
    expect(transit).toContain('A shared taxi or minibus to Santa Marta, about 75 minutes to two and a half hours.')
    expect(transit).not.toContain('>Budget<')
    expect(guide).not.toContain('>Luxury<')

    expect(html.match(/"@type":"AggregateOffer"/g)).toHaveLength(9)
    expect(html).toContain(
      '"name":"Water / coconut in Palomino","priceCurrency":"COP","lowPrice":2000,"highPrice":15000,"description":"Coconut water on the beach at the low end; a fresh juice or cold coconut at a street stall costs more."',
    )
    expect(html).toContain(
      '"name":"Local beer (Budget) in Palomino","priceCurrency":"COP","lowPrice":6000,"highPrice":6000,"description":"A beer from a vendor on the beach."',
    )
    expect(html).toContain(
      '"name":"Local beer (Mid-range) in Palomino","priceCurrency":"COP","lowPrice":10000,"highPrice":15000,"description":"A domestic or imported beer at a beachfront restaurant."',
    )
    expect(html).toContain(
      '"name":"Typical dinner (Mid-range) in Palomino","priceCurrency":"COP","lowPrice":25000,"highPrice":60000,"description":"A main at a mid-range restaurant in town."',
    )
    expect(html).toContain(
      '"name":"Coffee in Palomino","priceCurrency":"COP","lowPrice":3000,"highPrice":12000,"description":"Simple tinto or guesthouse coffee at the low end; beach-strip cafés charge tourist prices."',
    )
    expect(html).not.toContain('(Luxury) in Palomino')
    expect(html).toContain('https://colombiamove.com/blog/palomino-colombia-guide/')
    expect(html).toContain('https://www.alohapalomino.com/es/post/costo-de-vida-en-palomino-para-n%C3%B3madas-digitales-2026-gu%C3%ADa-de-presupuesto-mensual')
    expect(html).toContain('https://www.alohapalomino.com/es/post/comida-t%C3%ADpica-de-palomino-fritos-jugos-y-platos-coste%C3%B1os-2026')
    expect(html).toContain('https://www.makaopalomino.com/_files/ugd/b183ce_2754287f044c48a89fea7af7c51660e2.pdf')
  })

  it('groups Cartagena under Food and drink and Getting around, and leaves Bogotá as a flat list', () => {
    if (!bogota || !colombia) throw new Error('Bogotá missing from catalogue')
    const cartagena = catalogue.places.find((place) => place.slug === 'cartagena')
    if (!cartagena) throw new Error('Cartagena missing from catalogue')

    const cartagenaHtml = renderPlacePage({
      place: cartagena,
      country: colombia,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const guide = cartagenaHtml.slice(
      cartagenaHtml.indexOf('Cartagena price guide'),
      cartagenaHtml.indexOf('id="converter-root"'),
    )
    const food = guide.indexOf('Food and drink')
    const getting = guide.indexOf('Getting around')
    expect(food).toBeGreaterThan(-1)
    expect(getting).toBeGreaterThan(food)
    expect(guide).not.toContain('href=')

    let at = -1
    for (const label of ['Coffee', 'Casual lunch', 'Local beer', 'Bottled water', 'Typical dinner', 'Short taxi', 'City bus']) {
      const next = guide.indexOf(`>${label}<`)
      expect(next).toBeGreaterThan(at)
      at = next
    }
    expect(guide.indexOf('Food and drink')).toBeLessThan(guide.indexOf('>Coffee<'))
    expect(guide.indexOf('Getting around')).toBeLessThan(guide.indexOf('>Short taxi<'))
    expect(guide.indexOf('>Typical dinner<')).toBeLessThan(guide.indexOf('Getting around'))

    const bogotaHtml = renderPlacePage({
      place: bogota,
      country: colombia,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const bogotaGuide = bogotaHtml.slice(
      bogotaHtml.indexOf('Bogotá price guide'),
      bogotaHtml.indexOf('id="converter-root"'),
    )
    expect(bogotaGuide).not.toContain('Food and drink')
    expect(bogotaGuide).not.toContain('Getting around')
    expect(bogotaGuide.indexOf('>Short taxi / app ride<')).toBeLessThan(bogotaGuide.indexOf('>Typical dinner<'))
  })

  it('shows Cartagena bands where the price splits, one range where it does not, and one offer per band', () => {
    const cartagena = catalogue.places.find((place) => place.slug === 'cartagena')
    if (!cartagena || !bogota || !colombia) throw new Error('Place missing from catalogue')
    const html = renderPlacePage({
      place: cartagena,
      country: colombia,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const guide = html.slice(html.indexOf('Cartagena price guide'), html.indexOf('id="converter-root"'))
    const coffee = guide.slice(guide.indexOf('>Coffee<'), guide.indexOf('>Casual lunch<'))
    const lunch = guide.slice(guide.indexOf('>Casual lunch<'), guide.indexOf('>Local beer<'))
    const dinner = guide.slice(guide.indexOf('>Typical dinner<'), guide.indexOf('>Short taxi<'))
    const bus = guide.slice(guide.indexOf('>City bus<'))

    expect(coffee.indexOf('>Budget<')).toBeLessThan(coffee.indexOf('>Mid-range<'))
    expect(coffee).toContain('COP 3,000 to 6,000')
    expect(coffee).toContain('A coffee in a neighbourhood spot, where residents buy it.')
    expect(coffee).toContain('COP 8,000 to 15,000')
    expect(coffee).toContain('A coffee in a tourist-area café.')
    expect(coffee.indexOf('>Mid-range<')).toBeLessThan(coffee.indexOf('No luxury band for this item in Cartagena'))
    expect(coffee).not.toContain('>Luxury<')
    expect(coffee).not.toContain('A regular cappuccino in the city.')
    expect(coffee).not.toContain('COP 3,000 to 15,000')

    expect(lunch.indexOf('>Budget<')).toBeLessThan(lunch.indexOf('>Mid-range<'))
    expect(lunch).toContain('COP 10,000 to 15,000')
    expect(lunch).toContain(
      'A menú del día at a neighbourhood fonda: soup, main, rice, beans, salad, and a drink.',
    )
    expect(lunch).toContain('COP 28,000 to 35,000')
    expect(lunch).toContain('A set lunch inside the walls.')
    expect(lunch.indexOf('>Mid-range<')).toBeLessThan(lunch.indexOf('No luxury band for this item in Cartagena'))
    expect(lunch).not.toContain('>Luxury<')
    expect(lunch).not.toContain('COP 10,000 to 35,000')
    const lunchMissing = lunch.slice(lunch.indexOf('A set lunch inside the walls.'))
    expect(lunchMissing).not.toContain('COP')
    expect(lunchMissing).not.toMatch(/<a[\s>]/)
    expect(lunchMissing).not.toMatch(/<button/)
    expect(lunch).not.toContain('<svg')

    const beer = guide.slice(guide.indexOf('>Local beer<'), guide.indexOf('>Bottled water<'))
    expect(beer.indexOf('>Budget<')).toBeLessThan(beer.indexOf('>Mid-range<'))
    expect(beer).toContain('COP 3,500 to 6,000')
    expect(beer).toContain('A bottle of Águila or Club Colombia from a neighbourhood tienda.')
    expect(beer).toContain('COP 10,000 to 18,000')
    expect(beer).toContain('The same beers in a tourist bar.')
    expect(beer.indexOf('>Mid-range<')).toBeLessThan(beer.indexOf('No luxury band for this item in Cartagena'))
    expect(beer).not.toContain('>Luxury<')
    expect(beer).not.toContain('COP 3,500 to 18,000')
    const beerMissing = beer.slice(beer.indexOf('The same beers in a tourist bar.'))
    expect(beerMissing).not.toContain('COP')
    expect(beerMissing).not.toMatch(/<a[\s>]/)
    expect(beerMissing).not.toMatch(/<button/)

    const water = guide.slice(guide.indexOf('>Bottled water<'), guide.indexOf('>Typical dinner<'))
    expect(water.indexOf('>Budget<')).toBeLessThan(water.indexOf('>Mid-range<'))
    expect(water).toContain('COP 3,495 to 5,100')
    expect(water).toContain('A 1.5 litre bottle from a neighbourhood shop.')
    expect(water).toContain('COP 6,000 to 9,421')
    expect(water).toContain('A small restaurant bottle.')
    expect(water.indexOf('>Mid-range<')).toBeLessThan(water.indexOf('No luxury band for this item in Cartagena'))
    expect(water).not.toContain('>Luxury<')
    expect(water).not.toContain('COP 3,495 to 9,421')
    expect(water).not.toContain('A small restaurant bottle, not a shop litre.')
    expect(water).not.toContain('A 600 ml bottle from a corner tienda.')
    const waterMissing = water.slice(water.indexOf('A small restaurant bottle.'))
    expect(waterMissing).not.toContain('COP')
    expect(waterMissing).not.toMatch(/<a[\s>]/)
    expect(waterMissing).not.toMatch(/<button/)

    expect(dinner.match(/Typical dinner/g)).toHaveLength(1)
    expect(dinner.indexOf('>Budget<')).toBeLessThan(dinner.indexOf('>Mid-range<'))
    expect(dinner.indexOf('>Mid-range<')).toBeLessThan(dinner.indexOf('>Luxury<'))
    expect(dinner).toContain('COP 15,000 to 25,000')
    expect(dinner).toContain('A main at a casual local restaurant in Getsemaní.')
    expect(dinner).toContain('COP 45,000 to 65,000')
    expect(dinner).toContain('A main at a mid-range restaurant in the Walled City or Getsemaní.')
    expect(dinner).toContain('COP 60,000 to 100,000')
    expect(dinner).toContain('A main at an upscale restaurant in the Walled City, San Diego, or on a rooftop.')
    expect(dinner).not.toContain('COP 15,000 to 100,000')
    expect(dinner).not.toContain('<svg')
    expect(guide).not.toContain('£')
    expect(guide).not.toContain('US$')
    expect(html).not.toContain('?currency')
    const pickerAt = html.indexOf('id="place-picker"')
    const guideAt = html.indexOf('class="guide"')
    const noteAt = html.indexOf('Typical ranges, not a live menu.')
    const converterAt = html.indexOf('id="converter-root"')
    const sourcesAt = html.indexOf('aria-label="Sources"')
    const lede = html.slice(html.indexOf('class="place-title"'), pickerAt)
    expect(lede).toContain('Cartagena is the dearest city in Colombia for a tourist.')
    expect(pickerAt).toBeLessThan(guideAt)
    expect(guideAt).toBeLessThan(noteAt)
    expect(noteAt).toBeLessThan(converterAt)
    expect(sourcesAt).toBeGreaterThan(converterAt)

    expect(bus).toContain('COP 3,900 to 4,000')
    expect(bus).toContain('Official 2026 urban bus and buseta fare. A microbus is the low end of this span.')
    expect(bus).not.toContain('>Budget<')
    expect(guide).toContain('COP 12,250 to 18,300')

    const offers = [...html.matchAll(/"@type":"AggregateOffer"/g)]
    expect(offers).toHaveLength(13)
    expect(html).toContain(
      '"name":"Coffee (Budget) in Cartagena","priceCurrency":"COP","lowPrice":3000,"highPrice":6000,"description":"A coffee in a neighbourhood spot, where residents buy it."',
    )
    expect(html).toContain(
      '"name":"Casual lunch (Budget) in Cartagena","priceCurrency":"COP","lowPrice":10000,"highPrice":15000,"description":"A menú del día at a neighbourhood fonda: soup, main, rice, beans, salad, and a drink."',
    )
    expect(html).toContain(
      '"name":"Casual lunch (Mid-range) in Cartagena","priceCurrency":"COP","lowPrice":28000,"highPrice":35000,"description":"A set lunch inside the walls."',
    )
    expect(html).toContain(
      '"name":"Local beer (Budget) in Cartagena","priceCurrency":"COP","lowPrice":3500,"highPrice":6000,"description":"A bottle of Águila or Club Colombia from a neighbourhood tienda."',
    )
    expect(html).toContain(
      '"name":"Bottled water (Budget) in Cartagena","priceCurrency":"COP","lowPrice":3495,"highPrice":5100,"description":"A 1.5 litre bottle from a neighbourhood shop."',
    )
    expect(html).toContain(
      '"name":"Bottled water (Mid-range) in Cartagena","priceCurrency":"COP","lowPrice":6000,"highPrice":9421,"description":"A small restaurant bottle."',
    )
    expect(html).toContain(
      '"name":"Typical dinner (Luxury) in Cartagena","priceCurrency":"COP","lowPrice":60000,"highPrice":100000,"description":"A main at an upscale restaurant in the Walled City, San Diego, or on a rooftop."',
    )
    expect(html).toContain(
      '"name":"City bus in Cartagena","priceCurrency":"COP","lowPrice":3900,"highPrice":4000,"description":"Official 2026 urban bus and buseta fare. A microbus is the low end of this span."',
    )
    expect(html).not.toContain('https://ttdi.net/co/cartagena/cost-per-day/')
    expect(html).toContain('https://two.travel/cartagena/cost-of-food-cartagena-colombia/')
    expect(html).toContain('https://spendsanity.com/colombia/cartagena/beer')
    expect(html).toContain('https://spendsanity.com/colombia/cartagena/coffee')
    expect(html).toContain('https://thecartagena.guide/best-restaurants-cartagena/')
    expect(html).toContain('Numbeo Cartagena prices, October 2026')

    const bogotaHtml = renderPlacePage({
      place: bogota,
      country: colombia,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    expect(bogotaHtml.match(/"@type":"AggregateOffer"/g)).toHaveLength(7)
    expect(bogotaHtml).toContain('"name":"Casual lunch in Bogotá","priceCurrency":"COP","lowPrice":12000,"highPrice":22000')
    expect(bogotaHtml).not.toContain('Mid-range')
    const bogotaGuide = bogotaHtml.slice(bogotaHtml.indexOf('Bogotá price guide'), bogotaHtml.indexOf('id="converter-root"'))
    expect(bogotaGuide).not.toContain('No luxury band')
    expect(bogotaGuide).not.toContain('No budget band')
    expect(beer.match(/Local beer/g)).toHaveLength(1)
    const taxi = guide.slice(guide.indexOf('>Short taxi<'), guide.indexOf('>City bus<'))
    expect(taxi.match(/Short taxi/g)).toHaveLength(1)
    expect(taxi).toContain('The 2026 city-set minimum for a one-neighbourhood hop. Bocagrande to Manga is the top of this span.')
    expect(taxi).not.toContain('>Budget<')
    expect(taxi).not.toContain('No luxury band')
  })

  it('shows a muted card when a banded item has no budget band', () => {
    const cartagena = catalogue.places.find((place) => place.slug === 'cartagena')
    if (!cartagena || !colombia) throw new Error('Cartagena missing from catalogue')
    const place = {
      ...cartagena,
      items: cartagena.items.map((item) =>
        item.id === 'dinner' && 'bands' in item && item.bands
          ? { ...item, bands: item.bands.filter((band) => band.name !== 'budget') }
          : item,
      ),
    }
    const html = renderPlacePage({
      place,
      country: colombia,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const guide = html.slice(html.indexOf('Cartagena price guide'), html.indexOf('id="converter-root"'))
    const dinner = guide.slice(guide.indexOf('>Typical dinner<'), guide.indexOf('>Short taxi<'))
    const missing = dinner.slice(0, dinner.indexOf('>Mid-range<'))

    expect(dinner).toContain('No budget band for this item in Cartagena')
    expect(dinner.indexOf('No budget band for this item in Cartagena')).toBeLessThan(dinner.indexOf('>Mid-range<'))
    expect(dinner.indexOf('>Mid-range<')).toBeLessThan(dinner.indexOf('>Luxury<'))
    expect(missing).not.toContain('COP')
    expect(missing).not.toContain('>Budget<')
    expect(missing).not.toMatch(/<a[\s>]/)
    expect(missing).not.toMatch(/<button/)
    expect(html).not.toContain('Typical dinner (Budget) in Cartagena')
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

  it('answers a Salkantay cost search in soles and dates the check to October 2026', () => {
    const salkantay = catalogue.places.find((place) => place.slug === 'salkantay')
    const peru = catalogue.countries.find((country) => country.slug === 'peru')
    if (!salkantay || !peru) throw new Error('Salkantay missing from catalogue')
    const html = renderPlacePage({
      place: salkantay,
      country: peru,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const answer =
      'A foreign adult Machu Picchu ticket is S/152, or S/163 with the 2026 conservation surcharge. An independent lunch in Aguas Calientes starts around S/10, and meals on an organised trek are usually included. A horse for a tough section is about S/80.'

    expect(html).toContain('<title>Prices for Salkantay Trek, Peru (PEN) | CostThere</title>')
    expect(html).toContain(answer)
    expect(html).toContain(`<meta name="description" content="${answer}" />`)
    expect(html).toContain(`<meta property="og:description" content="${answer}" />`)
    expect(html).toContain(`"description":"${answer}"`)
    expect(html).toContain(
      'Verified against Salkantay trek price guide 2026, Ali Peru Treks and Peru trip cost 2026, Journey Machu Picchu, sources checked October 2026.',
    )
    expect(html).not.toContain('Typical prices for Salkantay Trek')
    expect(html).not.toContain('sources checked September 2026.')
    expect(html.toLowerCase()).not.toContain('live price')
    expect(html.toLowerCase()).not.toContain('will be charged')
  })

  it('groups Salkantay under Eating and drinking and Fees and kit', () => {
    const salkantay = catalogue.places.find((place) => place.slug === 'salkantay')
    const peru = catalogue.countries.find((country) => country.slug === 'peru')
    if (!salkantay || !peru) throw new Error('Salkantay missing from catalogue')
    const html = renderPlacePage({
      place: salkantay,
      country: peru,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const guide = html.slice(html.indexOf('Salkantay Trek price guide'), html.indexOf('id="converter-root"'))
    const eating = guide.indexOf('Eating and drinking')
    const fees = guide.indexOf('Fees and kit')

    expect(eating).toBeGreaterThan(-1)
    expect(fees).toBeGreaterThan(eating)
    expect(guide).not.toContain('href=')

    let at = -1
    for (const label of [
      'Trail or Aguas Calientes meal',
      'Bottled water on trail',
      'Snacks / coca sweets',
      'Tips for the crew',
      'Horse for a tough section',
      'Machu Picchu entrance',
      'Sleeping bag and poles',
    ]) {
      const next = guide.indexOf(`>${label}<`)
      expect(next).toBeGreaterThan(at)
      at = next
    }
    expect(guide.indexOf('Eating and drinking')).toBeLessThan(guide.indexOf('>Trail or Aguas Calientes meal<'))
    expect(guide.indexOf('Fees and kit')).toBeLessThan(guide.indexOf('>Tips for the crew<'))
    expect(guide.indexOf('>Snacks / coca sweets<')).toBeLessThan(guide.indexOf('Fees and kit'))
  })

  it('keeps Salkantay posted fees and included meals as one range and one offer', () => {
    const salkantay = catalogue.places.find((place) => place.slug === 'salkantay')
    const peru = catalogue.countries.find((country) => country.slug === 'peru')
    if (!salkantay || !peru) throw new Error('Salkantay missing from catalogue')
    const html = renderPlacePage({
      place: salkantay,
      country: peru,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const guide = html.slice(html.indexOf('Salkantay Trek price guide'), html.indexOf('id="converter-root"'))
    const meal = guide.slice(guide.indexOf('>Trail or Aguas Calientes meal<'), guide.indexOf('>Bottled water on trail<'))
    const horse = guide.slice(guide.indexOf('>Horse for a tough section<'), guide.indexOf('>Machu Picchu entrance<'))
    const entrance = guide.slice(guide.indexOf('>Machu Picchu entrance<'), guide.indexOf('>Sleeping bag and poles<'))
    const rental = guide.slice(guide.indexOf('>Sleeping bag and poles<'))

    expect(meal).toContain('S/ 10.00 to 40.00')
    expect(meal).toContain('Meals on an organised trek are usually included.')
    expect(meal).not.toContain('>Budget<')
    expect(meal).not.toContain('>Mid-range<')
    expect(meal).not.toContain('>Luxury<')

    expect(horse).toContain('S/ 80.00')
    expect(horse).not.toContain('S/ 80.00 to')
    expect(horse).toContain('Emergency horse hire is often quoted around S/80.')
    expect(horse).not.toContain('>Budget<')

    expect(entrance).toContain('S/ 152.00 to 163.00')
    expect(entrance).toContain('Foreign adult ticket is S/152, plus an 11-sol conservation surcharge in 2026.')
    expect(entrance).not.toContain('>Budget<')
    expect(entrance).not.toContain('>Mid-range<')
    expect(entrance).not.toContain('S/ 152.00 to 200.00')

    expect(rental).toContain('S/ 90.00 to 130.00')
    expect(rental).toContain('Typical combined rental is about US$25–35 if your package does not include them.')
    expect(rental).not.toContain('>Budget<')

    expect(guide).not.toContain('>Budget<')
    expect(guide).not.toContain('No luxury band')
    expect(guide).not.toContain('No budget band')
    expect(guide).not.toContain('>Mid-range<')
    expect(guide).not.toContain('>Luxury<')

    expect(html.match(/"@type":"AggregateOffer"/g)).toHaveLength(7)
    expect(html).toContain(
      '"name":"Trail or Aguas Calientes meal in Salkantay Trek","priceCurrency":"PEN","lowPrice":10,"highPrice":40,"description":"Meals on an organised trek are usually included. Independent lunches in Aguas Calientes start around S/10 and climb fast."',
    )
    expect(html).toContain(
      '"name":"Horse for a tough section in Salkantay Trek","priceCurrency":"PEN","lowPrice":80,"highPrice":80,"description":"Emergency horse hire is often quoted around S/80. Confirm with the guide before you need it."',
    )
    expect(html).toContain(
      '"name":"Machu Picchu entrance in Salkantay Trek","priceCurrency":"PEN","lowPrice":152,"highPrice":163,"description":"Foreign adult ticket is S/152, plus an 11-sol conservation surcharge in 2026. Circuits with Huayna Picchu cost more."',
    )
    expect(html).not.toContain('(Budget)')
    expect(html).not.toContain('(Mid-range)')
    expect(html).not.toContain('(Luxury)')
  })

  it('states the country average for coffee, lunch, beer, and dinner in local currency', () => {
    if (!bogota || !colombia) throw new Error('Bogotá missing from catalogue')
    const html = renderPublished(bogota)
    const body = html.slice(html.indexOf('<body>'))
    const lede = 'Typical prices in Bogotá, Colombia, sources checked September 2026.'

    expect(html).toContain(`<meta name="description" content="${lede}" />`)
    expect(html).toContain(`<meta property="og:description" content="${lede}" />`)
    expect(html).toContain(`"description":"${lede}"`)
    expect(region(body, 'Comparison')).toContain(
      'The country average is COP 8,700 for coffee, COP 19,400 for lunch, COP 10,500 for beer, and COP 45,300 for dinner.',
    )
    expect(body.indexOf(lede)).toBeLessThan(body.indexOf('aria-label="Comparison"'))
    expect(body.indexOf('aria-label="Comparison"')).toBeLessThan(body.indexOf('id="place-picker"'))
    expect(body.indexOf('id="place-picker"')).toBeLessThan(body.indexOf('class="guide"'))

    const lima = catalogue.places.find((place) => place.slug === 'lima')
    if (!lima) throw new Error('Lima missing from catalogue')
    expect(region(renderPublished(lima), 'Comparison')).toContain(
      'The country average is S/ 11.25 for coffee,',
    )
  })

  it('names the cheapest city, and links to it only from a dearer city', () => {
    const salento = catalogue.places.find((place) => place.slug === 'salento')
    const arequipa = catalogue.places.find((place) => place.slug === 'arequipa')
    const lima = catalogue.places.find((place) => place.slug === 'lima')
    if (!bogota || !salento || !arequipa || !lima) throw new Error('Cheapest city fixture missing from catalogue')

    const salentoComparison = region(renderPublished(salento), 'Comparison')
    expect(salentoComparison).toContain('Salento is the cheapest city.')
    expect(salentoComparison).not.toContain('href="/colombia/salento"')

    const bogotaComparison = region(renderPublished(bogota), 'Comparison')
    expect(bogotaComparison).toContain('<a href="/colombia/salento">Salento</a> is the cheapest city.')
    expect(bogotaComparison).not.toContain('href="/colombia/bogota"')

    const arequipaComparison = region(renderPublished(arequipa), 'Comparison')
    expect(arequipaComparison).toContain('Arequipa is the cheapest city.')
    expect(arequipaComparison).not.toContain('href="/peru/arequipa"')

    expect(region(renderPublished(lima), 'Comparison')).toContain(
      '<a href="/peru/arequipa">Arequipa</a> is the cheapest city.',
    )
  })

  it('links every city on a tied cheapest sum, and not the page itself', () => {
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
      slug,
      name,
      kind: 'city' as const,
      countrySlug: 'colombia',
      items: (['coffee', 'lunch', 'beer', 'dinner'] as const).map((id, index) => priced(id, amounts[index])),
    })
    const alpha = city('alpha', 'Alpha', [1, 2, 3, 4])
    const beta = city('beta', 'Beta', [4, 3, 2, 1])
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
    const cartagena = catalogue.places.find((place) => place.slug === 'cartagena')
    if (!cartagena?.brief) throw new Error('Cartagena missing a brief from the catalogue')
    expect(bogota.brief).toBeUndefined()
    expect(renderPublished(bogota)).not.toContain('aria-label="Brief"')

    const cartagenaBody = renderPublished(cartagena).slice(renderPublished(cartagena).indexOf('<body>'))
    expect(region(cartagenaBody, 'Brief')).toContain('5.5 million passengers')
    expect(region(cartagenaBody, 'Brief')).toContain('main cruise port')
    expect(cartagenaBody.indexOf('aria-label="Comparison"')).toBeLessThan(cartagenaBody.indexOf('aria-label="Brief"'))
    expect(cartagenaBody.indexOf('aria-label="Brief"')).toBeLessThan(
      cartagenaBody.indexOf('Use this page to judge a price in Cartagena.'),
    )

    const brief = 'A fixture brief sits on this place.'
    const html = renderPublished({ ...bogota, brief })
    const body = html.slice(html.indexOf('<body>'))
    const lede = 'Typical prices in Bogotá, Colombia, sources checked September 2026.'
    expect(region(body, 'Brief')).toContain(brief)
    expect(body.indexOf(lede)).toBeLessThan(body.indexOf('aria-label="Comparison"'))
    expect(body.indexOf('aria-label="Comparison"')).toBeLessThan(body.indexOf('aria-label="Brief"'))
    expect(body.indexOf('aria-label="Brief"')).toBeLessThan(body.indexOf('Use this page to judge a price in Bogotá.'))
    expect(body.indexOf('Use this page to judge a price in Bogotá.')).toBeLessThan(body.indexOf('id="place-picker"'))
    expect(body.indexOf('id="place-picker"')).toBeLessThan(body.indexOf('class="guide"'))
    expect(body.indexOf('class="guide"')).toBeLessThan(body.indexOf('id="converter-root"'))
    expect(html).toContain(
      '<meta name="description" content="Typical prices in Bogotá, Colombia, sources checked September 2026." />',
    )
    expect(bogota.brief).toBeUndefined()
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
    expect(html).toContain('COP 8,700')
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
    expect(html).toContain('href="/peru">Peru prices</a>')
    expect(html).toContain('<h3><a href="/colombia">Colombia</a></h3>')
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
    expect(html).toContain('data-cloud-amount="8700" data-cloud-currency="COP"')
    expect(html).toContain('data-cloud-amount="8" data-cloud-currency="PEN"')
    expect(html).toContain('data-cloud-amount="15000" data-cloud-currency="COP"')
    expect(html).toContain('data-cloud-amount="45000" data-cloud-currency="VND"')
    expect(html).toContain('data-cloud-amount="180" data-cloud-currency="JPY"')
    expect(html).toContain('class="price-cloud-local">€4</span>')
    expect(html).toContain('class="price-cloud-local">COP 8,700</span>')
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
  return renderPlacePage({
    place,
    country,
    siblings,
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
