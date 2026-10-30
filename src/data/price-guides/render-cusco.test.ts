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
      'Verified against Currency and cash in Cusco, Rainbow Mountain Peru, Peru travel costs 2026, The Peru Guides, How much is a beer in Peru, The Andean Post, How to get around Cusco, Ticket Machu Picchu, Peru tourism statistics, The Peru Guides, and Cusco region tourism statistics, Road Genius, sources checked October 2026.',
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

  it('shows Cusco bands for beer, one range where the price does not split, and names Cusqueña', () => {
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
    expect(beer.indexOf('>Mid-range<')).toBeLessThan(beer.indexOf('No luxury band for this item in Cusco'))
    expect(beer).not.toContain('>Luxury<')
    expect(beer).not.toContain('S/ 5.00 to 15.00')
    const beerMissing = beer.slice(beer.indexOf('A grande of Cusqueña at a historic-centre restaurant or bar.'))
    expect(beerMissing).not.toContain('S/')
    expect(beerMissing).not.toMatch(/<a[\s>]/)
    expect(beerMissing).not.toMatch(/<button/)

    expect(coffee).toContain('S/ 8.00 to 15.00')
    expect(coffee).toContain('Plaza-facing cafés sit at the top. A side-street cup is closer to the low end.')
    expect(coffee).not.toContain('>Budget<')
    expect(lunch).toContain('S/ 12.00 to 20.00')
    expect(lunch).toContain('A menú del día at a local comedor: soup, a main, and juice.')
    expect(lunch).not.toContain('>Budget<')
    expect(water).toContain('S/ 2.00 to 4.00')
    expect(water).toContain('A shop bottle. Buy extras here before the trek.')
    expect(water).not.toContain('>Budget<')
    expect(dinner).toContain('S/ 35.00 to 65.00')
    expect(dinner).toContain('A mid-range restaurant main. Plaza tourist spots sit at the top of this span.')
    expect(dinner).not.toContain('>Budget<')
    expect(taxi).toContain('S/ 5.00 to 10.00')
    expect(taxi).toContain('A hop within the historic centre. Airport to centre is a different fare.')
    expect(taxi).not.toContain('>Budget<')
    expect(transit).toContain('S/ 1.00')
    expect(transit).not.toContain('S/ 1.00 to')
    expect(transit).toContain('Local minibus rides inside the city. Sacred Valley vans are a separate fare.')
    expect(transit).not.toContain('>Budget<')
    expect(guide).not.toContain('>Luxury<')
    expect(guide).not.toContain('COP')

    expect(html.match(/"@type":"AggregateOffer"/g)).toHaveLength(8)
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
      '"name":"Casual lunch in Cusco","priceCurrency":"PEN","lowPrice":12,"highPrice":20,"description":"A menú del día at a local comedor: soup, a main, and juice."',
    )
    expect(html).toContain(
      '"name":"Typical dinner in Cusco","priceCurrency":"PEN","lowPrice":35,"highPrice":65,"description":"A mid-range restaurant main. Plaza tourist spots sit at the top of this span."',
    )
    expect(html).toContain(
      '"name":"Combi / colectivo in Cusco","priceCurrency":"PEN","lowPrice":1,"highPrice":1,"description":"Local minibus rides inside the city. Sacred Valley vans are a separate fare."',
    )
    expect(html).not.toContain('(Luxury) in Cusco')
    expect(html).toContain(
      'https://www.rainbowmountainperu.com/blog/currency-and-cash-in-cusco-soles-dollars-atms-and-costs/',
    )
    expect(html).toContain('https://www.theperuguides.com/practical/peru-travel-costs/')
    expect(html).toContain('https://cobble.post.edu.pe/')
    expect(html).toContain('https://www.ticketmachupicchu.com/get-around-cusco/')
    expect(html).toContain('https://www.theperuguides.com/practical/peru-tourism-statistics/')
    expect(html).toContain('https://roadgenius.com/statistics/tourism/peru/cusco/')
  })
})
