import { describe, expect, it } from 'vitest'
import { loadCatalogue, renderPlacePage, repoRoot } from '../../../scripts/render-guides.mjs'

describe('Lima place page', () => {
  const catalogue = loadCatalogue(repoRoot)
  const peru = catalogue.countries.find((country) => country.slug === 'peru')

  it('answers a Lima cost search in soles and dates the check to October 2026', () => {
    const lima = catalogue.places.find((place) => place.slug === 'lima')
    if (!lima || !peru) throw new Error('Lima missing from catalogue')
    const html = renderPlacePage({
      place: lima,
      country: peru,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const answer =
      'Lima is a large coastal capital where tourist districts charge more than a neighbourhood table. Miraflores and Barranco price cafés, dinners, and taxis for visitors, while a weekday menú inland still costs little. Crossing town on the Metropolitano is cheap; eating in the hotel districts is where the bill grows. Day-to-day spend is in soles, and a visitor can eat well without spending like a tasting-menu night.'

    expect(html).toContain('<title>Prices in Lima, Peru (PEN) | CostThere</title>')
    expect(html).toContain(answer)
    expect(html).toContain(`<meta name="description" content="${answer}" />`)
    expect(html).toContain(`"description":"${answer}"`)
    expect(html).toContain(
      'Verified against Numbeo Lima prices, October 2026, Best restaurants in Lima for budget travelers 2026, Huacachina.com, Peru travel costs 2026, The Peru Guides, Tarifas del Metropolitano Lima 2026, MetroLima, Peru tourism statistics, Road Genius, and Peru tourism arrivals September 2026, Tourism Review, sources checked October 2026.',
    )
    expect(html).not.toContain('Typical prices in Lima')
    expect(html).not.toContain('sources checked September 2026.')
    expect(html.toLowerCase()).not.toContain('live price')
    expect(html.toLowerCase()).not.toContain('will be charged')
  })

  it('groups Lima under Food and drink then Getting around', () => {
    const lima = catalogue.places.find((place) => place.slug === 'lima')
    if (!lima || !peru) throw new Error('Lima missing from catalogue')
    const html = renderPlacePage({
      place: lima,
      country: peru,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const guide = html.slice(html.indexOf('Lima price guide'), html.indexOf('id="converter-root"'))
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
      'Short taxi / Uber',
      'Metropolitano',
    ]) {
      const next = guide.indexOf(`>${label}<`)
      expect(next).toBeGreaterThan(at)
      at = next
    }
    expect(guide.indexOf('Food and drink')).toBeLessThan(guide.indexOf('>Coffee<'))
    expect(guide.indexOf('>Typical dinner<')).toBeLessThan(guide.indexOf('Getting around'))
    expect(guide.indexOf('Getting around')).toBeLessThan(guide.indexOf('>Short taxi / Uber<'))
  })

  it('shows Lima ranges, names the local beer, and lists the source URLs', () => {
    const lima = catalogue.places.find((place) => place.slug === 'lima')
    if (!lima || !peru) throw new Error('Lima missing from catalogue')
    const html = renderPlacePage({
      place: lima,
      country: peru,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const guide = html.slice(html.indexOf('Lima price guide'), html.indexOf('id="converter-root"'))
    const coffee = guide.slice(guide.indexOf('>Coffee<'), guide.indexOf('>Casual lunch<'))
    const lunch = guide.slice(guide.indexOf('>Casual lunch<'), guide.indexOf('>Local beer<'))
    const beer = guide.slice(guide.indexOf('>Local beer<'), guide.indexOf('>Bottled water<'))
    const water = guide.slice(guide.indexOf('>Bottled water<'), guide.indexOf('>Typical dinner<'))
    const dinner = guide.slice(guide.indexOf('>Typical dinner<'), guide.indexOf('>Short taxi / Uber<'))
    const taxi = guide.slice(guide.indexOf('>Short taxi / Uber<'), guide.indexOf('>Metropolitano<'))
    const transit = guide.slice(guide.indexOf('>Metropolitano<'))

    expect(coffee).toContain('S/ 9.00 to 15.00')
    expect(coffee).toContain('A regular cappuccino. Miraflores cafés sit at the top of the range.')
    expect(coffee).not.toContain('>Budget<')
    expect(lunch).toContain('S/ 10.00 to 25.00')
    expect(lunch).toContain(
      'A set lunch menú: starter, main, and a drink. Tourist-core boards sit higher than inland spots.',
    )
    expect(lunch).not.toContain('>Budget<')
    expect(beer).toContain('S/ 6.00 to 20.00')
    expect(beer).toContain('A pint of Cusqueña or Pilsen Callao. Shop bottles sit lower.')
    expect(beer).not.toContain('>Budget<')
    expect(water).toContain('S/ 2.00 to 4.00')
    expect(water).toContain('A 1.5 L bottle from a shop, not a hotel fridge.')
    expect(water).not.toContain('>Budget<')
    expect(dinner).toContain('S/ 40.00 to 70.00')
    expect(dinner).toContain('A sit-down dinner with a drink. Rooftop nights and tasting menus sit well above this.')
    expect(dinner).not.toContain('>Budget<')
    expect(taxi).toContain('S/ 8.00 to 18.00')
    expect(taxi).toContain('An Uber or InDrive hop across town. Airport to Miraflores is a different fare.')
    expect(taxi).not.toContain('>Budget<')
    expect(transit).toContain('S/ 3.20 to 3.50')
    expect(transit).toContain('Trunk fare, or trunk plus a feeder. Cheapest way across town.')
    expect(transit).not.toContain('>Budget<')
    expect(guide).not.toContain('>Luxury<')
    expect(guide).not.toContain('COP')

    expect(html.match(/"@type":"AggregateOffer"/g)).toHaveLength(7)
    expect(html).toContain(
      '"name":"Coffee in Lima","priceCurrency":"PEN","lowPrice":9,"highPrice":15,"description":"A regular cappuccino. Miraflores cafés sit at the top of the range."',
    )
    expect(html).toContain(
      '"name":"Local beer in Lima","priceCurrency":"PEN","lowPrice":6,"highPrice":20,"description":"A pint of Cusqueña or Pilsen Callao. Shop bottles sit lower."',
    )
    expect(html).toContain(
      '"name":"Metropolitano in Lima","priceCurrency":"PEN","lowPrice":3.2,"highPrice":3.5,"description":"Trunk fare, or trunk plus a feeder. Cheapest way across town."',
    )
    expect(html).toContain('https://www.numbeo.com/cost-of-living/in/Lima')
    expect(html).toContain('https://www.huacachina.com/travel-tips/best-restaurants-in-lima-for-budget-travelers/')
    expect(html).toContain('https://www.theperuguides.com/practical/peru-travel-costs/')
    expect(html).toContain('https://metrolima.info/metropolitano/tarifas/')
    expect(html).toContain('https://roadgenius.com/statistics/tourism/peru/')
    expect(html).toContain(
      'https://www.tourism-review.com/perus-tourism-sector-reported-continued-decrease-news15688',
    )
  })
})
