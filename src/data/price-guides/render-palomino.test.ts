import { describe, expect, it } from 'vitest'
import { loadCatalogue, renderPlacePage, repoRoot } from '../../../scripts/render-guides.mjs'

describe('Palomino place page', () => {
  const catalogue = loadCatalogue(repoRoot)
  const colombia = catalogue.countries.find((country) => country.slug === 'colombia')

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
    expect(beer.indexOf('>Mid-range<')).toBeLessThan(beer.indexOf('>Luxury<'))
    expect(beer.indexOf('>Luxury<')).toBeLessThan(beer.indexOf('No luxury band for this item in Palomino'))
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
    expect(dinner.indexOf('>Mid-range<')).toBeLessThan(dinner.indexOf('>Luxury<'))
    expect(dinner.indexOf('>Luxury<')).toBeLessThan(dinner.indexOf('No luxury band for this item in Palomino'))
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
    expect(guide).toContain('>Luxury<')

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
})
