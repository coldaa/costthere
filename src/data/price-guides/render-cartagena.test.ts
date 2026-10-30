import { describe, expect, it } from 'vitest'
import { loadCatalogue, renderPlacePage, repoRoot } from '../../../scripts/render-guides.mjs'

describe('Cartagena place page', () => {
  const catalogue = loadCatalogue(repoRoot)
  const bogota = catalogue.places.find((place) => place.slug === 'bogota')
  const colombia = catalogue.countries.find((country) => country.slug === 'colombia')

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
    expect(guide.indexOf('src="/coffee.png"')).toBeGreaterThan(-1)
    expect(guide.indexOf('src="/coffee.png"')).toBeLessThan(guide.indexOf('>Coffee<'))
    expect(guide.indexOf('src="/lunch.png"')).toBeLessThan(guide.indexOf('>Casual lunch<'))
    expect(guide.indexOf('src="/beer.png"')).toBeLessThan(guide.indexOf('>Local beer<'))
    expect(guide.indexOf('src="/water.png"')).toBeLessThan(guide.indexOf('>Bottled water<'))
    expect(guide.indexOf('src="/dinner.png"')).toBeLessThan(guide.indexOf('>Typical dinner<'))
    expect(guide.indexOf('src="/taxi.png"')).toBeLessThan(guide.indexOf('>Short taxi<'))
    expect(guide.indexOf('src="/bus.png"')).toBeLessThan(guide.indexOf('>City bus<'))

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
    expect(coffee.indexOf('>Mid-range<')).toBeLessThan(coffee.indexOf('>Luxury<'))
    expect(coffee.indexOf('>Luxury<')).toBeLessThan(coffee.indexOf('No luxury band for this item in Cartagena'))
    expect(coffee).not.toContain('A regular cappuccino in the city.')
    expect(coffee).not.toContain('COP 3,000 to 15,000')

    expect(lunch.indexOf('>Budget<')).toBeLessThan(lunch.indexOf('>Mid-range<'))
    expect(lunch).toContain('COP 10,000 to 15,000')
    expect(lunch).toContain(
      'A menú del día at a neighbourhood fonda: soup, main, rice, beans, salad, and a drink.',
    )
    expect(lunch).toContain('COP 28,000 to 35,000')
    expect(lunch).toContain('A set lunch inside the walls.')
    expect(lunch.indexOf('>Mid-range<')).toBeLessThan(lunch.indexOf('>Luxury<'))
    expect(lunch.indexOf('>Luxury<')).toBeLessThan(lunch.indexOf('No luxury band for this item in Cartagena'))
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
    expect(beer.indexOf('>Mid-range<')).toBeLessThan(beer.indexOf('>Luxury<'))
    expect(beer.indexOf('>Luxury<')).toBeLessThan(beer.indexOf('No luxury band for this item in Cartagena'))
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
    expect(water.indexOf('>Mid-range<')).toBeLessThan(water.indexOf('>Luxury<'))
    expect(water.indexOf('>Luxury<')).toBeLessThan(water.indexOf('No luxury band for this item in Cartagena'))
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
})
