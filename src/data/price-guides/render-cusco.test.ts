import { describe, expect, it } from 'vitest'
import { loadCatalogue, renderPlacePage, repoRoot } from '../../../scripts/render-guides.mjs'

describe('Cusco place page', () => {
  const catalogue = loadCatalogue(repoRoot)
  const peru = catalogue.countries.find((country) => country.slug === 'peru')

  it('answers a Cusco cost search in soles and dates the check to October 2026', () => {
    const cusco = catalogue.places.find((place) => place.slug === 'cusco')
    if (!cusco || !peru) throw new Error('Cusco missing from catalogue')
    const html = renderPlacePage({
      place: cusco,
      country: peru,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const answer =
      'Cusco is a tourist city at altitude, and plaza-facing cafés and restaurants charge more than a side-street comedor. Day-to-day eating and getting around still cost a handful of soles rather than a restaurant bill, so a visitor who leaves the Plaza de Armas eats and moves cheaply by Andean-city standards. The Machu Picchu train and ticket sit outside this day-to-day spend.'

    expect(html).toContain('<title>Prices in Cusco, Peru (PEN) | CostThere</title>')
    expect(html).toContain(answer)
    expect(html).toContain(`<meta name="description" content="${answer}" />`)
    expect(html).toContain(`"description":"${answer}"`)
    expect(html).toContain(
      'Verified against Currency and cash in Cusco, Rainbow Mountain Peru, Best restaurants in Cusco 2026, Yapa Explorers, How much is a beer in Peru, The Andean Post, How to get around Cusco, Ticket Machu Picchu, Peru tourism statistics, The Peru Guides, and Cusco region tourism statistics, Road Genius, sources checked October 2026.',
    )
    expect(html).not.toContain('Typical prices in Cusco')
    expect(html).not.toContain('sources checked September 2026.')
    expect(html.toLowerCase()).not.toContain('live price')
    expect(html.toLowerCase()).not.toContain('will be charged')
  })

  it('groups Cusco under Food and drink and Getting around', () => {
    const cusco = catalogue.places.find((place) => place.slug === 'cusco')
    if (!cusco || !peru) throw new Error('Cusco missing from catalogue')
    const html = renderPlacePage({
      place: cusco,
      country: peru,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const guide = html.slice(html.indexOf('Cusco price guide'), html.indexOf('id="converter-root"'))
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
      'Bottled water',
      'Typical dinner',
      'Short taxi',
      'Combi / colectivo',
    ]) {
      const next = guide.indexOf(`>${label}<`)
      expect(next).toBeGreaterThan(at)
      at = next
    }
    expect(guide.indexOf('Food and drink')).toBeLessThan(guide.indexOf('>Coffee<'))
    expect(guide.indexOf('>Typical dinner<')).toBeLessThan(guide.indexOf('Getting around'))
    expect(guide.indexOf('Getting around')).toBeLessThan(guide.indexOf('>Short taxi<'))
  })

  it('shows Cusco bands where the price splits, one range where it does not, and names Cusqueña', () => {
    const cusco = catalogue.places.find((place) => place.slug === 'cusco')
    if (!cusco || !peru) throw new Error('Cusco missing from catalogue')
    const html = renderPlacePage({
      place: cusco,
      country: peru,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const guide = html.slice(html.indexOf('Cusco price guide'), html.indexOf('id="converter-root"'))
    const coffee = guide.slice(guide.indexOf('>Coffee<'), guide.indexOf('>Casual lunch<'))
    const lunch = guide.slice(guide.indexOf('>Casual lunch<'), guide.indexOf('>Local beer<'))
    const beer = guide.slice(guide.indexOf('>Local beer<'), guide.indexOf('>Bottled water<'))
    const water = guide.slice(guide.indexOf('>Bottled water<'), guide.indexOf('>Typical dinner<'))
    const dinner = guide.slice(guide.indexOf('>Typical dinner<'), guide.indexOf('>Short taxi<'))
    const taxi = guide.slice(guide.indexOf('>Short taxi<'), guide.indexOf('>Combi / colectivo<'))
    const transit = guide.slice(guide.indexOf('>Combi / colectivo<'))

    expect(beer.indexOf('>Budget<')).toBeLessThan(beer.indexOf('>Mid-range<'))
    expect(beer).toContain('S/ 5.00 to 6.00')
    expect(beer).toContain('A grande of Cusqueña from a side-street bodega.')
    expect(beer).toContain('S/ 10.00 to 15.00')
    expect(beer).toContain('A grande of Cusqueña at a historic-centre restaurant or bar.')
    expect(beer.indexOf('>Mid-range<')).toBeLessThan(beer.indexOf('>Luxury<'))
    expect(beer.indexOf('>Luxury<')).toBeLessThan(beer.indexOf('No luxury band for this item in Cusco'))
    expect(beer).not.toContain('S/ 5.00 to 15.00')
    const beerMissing = beer.slice(beer.indexOf('A grande of Cusqueña at a historic-centre restaurant or bar.'))
    expect(beerMissing).not.toContain('S/')
    expect(beerMissing).not.toMatch(/<a[\s>]/)
    expect(beerMissing).not.toMatch(/<button/)

    expect(coffee).toContain('S/ 8.00 to 15.00')
    expect(coffee).toContain('Plaza-facing cafés sit at the top. A side-street cup is closer to the low end.')
    expect(coffee).not.toContain('>Budget<')
    expect(lunch.indexOf('>Budget<')).toBeLessThan(lunch.indexOf('>Mid-range<'))
    expect(lunch).toContain('S/ 10.00 to 20.00')
    expect(lunch).toContain('A local restaurant lunch menu: soup, a main, and juice.')
    expect(lunch).toContain('S/ 50.00 to 90.00')
    expect(lunch).toContain('A meal at a tourist restaurant.')
    expect(lunch.indexOf('>Mid-range<')).toBeLessThan(lunch.indexOf('>Luxury<'))
    expect(lunch.indexOf('>Luxury<')).toBeLessThan(lunch.indexOf('No luxury band for this item in Cusco'))
    expect(lunch).not.toContain('S/ 10.00 to 90.00')
    expect(water).toContain('S/ 2.00 to 4.00')
    expect(water).toContain('A shop bottle. Buy extras here before the trek.')
    expect(water).not.toContain('>Budget<')
    expect(dinner).toContain('No budget band for this item in Cusco')
    expect(dinner.indexOf('No budget band for this item in Cusco')).toBeLessThan(dinner.indexOf('>Mid-range<'))
    expect(dinner.indexOf('>Mid-range<')).toBeLessThan(dinner.indexOf('>Luxury<'))
    expect(dinner).toContain('S/ 35.00 to 70.00')
    expect(dinner).toContain('A main at a tourist-facing restaurant.')
    expect(dinner).toContain('S/ 100.00 to 180.00')
    expect(dinner).toContain('A dinner at MAP Café or Chicha por Gastón Acurio, including drinks.')
    expect(dinner).not.toContain('S/ 35.00 to 180.00')
    expect(taxi).toContain('S/ 5.00 to 10.00')
    expect(taxi).toContain('A hop within the historic centre. Airport to centre is a different fare.')
    expect(taxi).not.toContain('>Budget<')
    expect(transit).toContain('S/ 1.00')
    expect(transit).not.toContain('S/ 1.00 to')
    expect(transit).toContain('Local minibus rides inside the city. Sacred Valley vans are a separate fare.')
    expect(transit).not.toContain('>Budget<')
    expect(guide).not.toContain('COP')

    expect(html.match(/"@type":"AggregateOffer"/g)).toHaveLength(10)
    expect(html).toContain(
      '"name":"Coffee in Cusco","priceCurrency":"PEN","lowPrice":8,"highPrice":15,"description":"Plaza-facing cafés sit at the top. A side-street cup is closer to the low end."',
    )
    expect(html).toContain(
      '"name":"Local beer (Budget) in Cusco","priceCurrency":"PEN","lowPrice":5,"highPrice":6,"description":"A grande of Cusqueña from a side-street bodega."',
    )
    expect(html).toContain(
      '"name":"Local beer (Mid-range) in Cusco","priceCurrency":"PEN","lowPrice":10,"highPrice":15,"description":"A grande of Cusqueña at a historic-centre restaurant or bar."',
    )
    expect(html).toContain(
      '"name":"Casual lunch (Budget) in Cusco","priceCurrency":"PEN","lowPrice":10,"highPrice":20,"description":"A local restaurant lunch menu: soup, a main, and juice."',
    )
    expect(html).toContain(
      '"name":"Casual lunch (Mid-range) in Cusco","priceCurrency":"PEN","lowPrice":50,"highPrice":90,"description":"A meal at a tourist restaurant."',
    )
    expect(html).toContain(
      '"name":"Typical dinner (Mid-range) in Cusco","priceCurrency":"PEN","lowPrice":35,"highPrice":70,"description":"A main at a tourist-facing restaurant."',
    )
    expect(html).toContain(
      '"name":"Typical dinner (Luxury) in Cusco","priceCurrency":"PEN","lowPrice":100,"highPrice":180,"description":"A dinner at MAP Café or Chicha por Gastón Acurio, including drinks."',
    )
    expect(html).toContain(
      '"name":"Combi / colectivo in Cusco","priceCurrency":"PEN","lowPrice":1,"highPrice":1,"description":"Local minibus rides inside the city. Sacred Valley vans are a separate fare."',
    )
    expect(html).toContain(
      'https://www.rainbowmountainperu.com/blog/currency-and-cash-in-cusco-soles-dollars-atms-and-costs/',
    )
    expect(html).toContain(
      'https://www.yapaexplorers.com/travel-guides/best-restaurants-in-cusco-where-i-ate-before-and-after-machu-picchu/',
    )
    expect(html).toContain('https://cobble.post.edu.pe/')
    expect(html).toContain('https://www.ticketmachupicchu.com/get-around-cusco/')
    expect(html).toContain('https://www.theperuguides.com/practical/peru-tourism-statistics/')
    expect(html).toContain('https://roadgenius.com/statistics/tourism/peru/cusco/')
    expect(html).not.toContain('https://www.theperuguides.com/practical/peru-travel-costs/')
  })
})
