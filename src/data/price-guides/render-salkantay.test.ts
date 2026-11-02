import { describe, expect, it } from 'vitest'
import { loadCatalogue, renderPlacePage, repoRoot } from '../../../scripts/render-guides.mjs'

describe('Salkantay place page', () => {
  const catalogue = loadCatalogue(repoRoot)

  it('answers a Salkantay cost search in soles and dates the check to November 2026', () => {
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
      'An organised Salkantay crossing usually folds trail meals and the Machu Picchu ticket into the package, so the cash you still need is for the crew, a bottle at camp, and food you buy yourself. A plate in a trail village is a different purchase from a menú or a long dinner in Aguas Calientes. The horse over the pass, the community checkpoint, and the ride out of Cusco are the other costs people meet in soles.'
    const brief =
      'The Salkantay trek is the most popular alternative route to Machu Picchu. The checkpoint fee at Mollepata goes directly to the community.'

    expect(html).toContain('<title>Prices for Salkantay Trek, Peru (PEN) | CostThere</title>')
    expect(html).toContain(answer)
    expect(html).toContain(`<meta name="description" content="${answer}" />`)
    expect(html).toContain(`<meta property="og:description" content="${answer}" />`)
    expect(html).toContain(`"description":"${answer}"`)
    expect(html).toContain(brief)
    expect(html.indexOf(answer)).toBeLessThan(html.indexOf(brief))
    expect(html.indexOf(brief)).toBeLessThan(
      html.indexOf(
        'Use this page to judge a price in Salkantay Trek. The guide is a typical range in Peruvian sol, and the converter puts an amount into your home currency.',
      ),
    )
    expect(html).toContain(
      'Verified against A solo Salkantay trek, Machu Picchu Trek, Salkantay trek to Machu Picchu, Machu Picchu Trek, Machu Picchu food and restaurants, The Only Peru Guide, Salkantay trek price guide 2026, Ali Peru Treks, and How much to tip on the Salkantay Trek, Salkantay.org, sources checked November 2026.',
    )
    expect(html).not.toContain('Typical prices for Salkantay Trek')
    expect(html).not.toContain('sources checked October 2026.')
    expect(html).not.toContain('sources checked September 2026.')
    expect(html.toLowerCase()).not.toContain('live price')
    expect(html.toLowerCase()).not.toContain('will be charged')
  })

  it('groups Salkantay under Eating and drinking, Getting there, and Fees and kit', () => {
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
    const getting = guide.indexOf('Getting there')
    const fees = guide.indexOf('Fees and kit')

    expect(eating).toBeGreaterThan(-1)
    expect(getting).toBeGreaterThan(eating)
    expect(fees).toBeGreaterThan(getting)
    expect(guide).not.toContain('href=')

    let at = -1
    for (const label of [
      'Trail or Aguas Calientes meal',
      'Bottled water on trail',
      'Kiwicha bar',
      'Ride to the trailhead',
      'Tips for the crew',
      'Horse for a tough section',
      'Machu Picchu entrance',
      'Salkantay community ticket',
    ]) {
      const next = guide.indexOf(`>${label}<`)
      expect(next).toBeGreaterThan(at)
      at = next
    }
    expect(guide.indexOf('Eating and drinking')).toBeLessThan(guide.indexOf('>Trail or Aguas Calientes meal<'))
    expect(guide.indexOf('>Kiwicha bar<')).toBeLessThan(guide.indexOf('Getting there'))
    expect(guide.indexOf('Getting there')).toBeLessThan(guide.indexOf('>Ride to the trailhead<'))
    expect(guide.indexOf('Fees and kit')).toBeLessThan(guide.indexOf('>Tips for the crew<'))
    expect(guide).not.toContain('Sleeping bag and poles')
  })

  it('bands the meal and the ride, and keeps posted fees as one range', () => {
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
    const water = guide.slice(guide.indexOf('>Bottled water on trail<'), guide.indexOf('>Kiwicha bar<'))
    const snack = guide.slice(guide.indexOf('>Kiwicha bar<'), guide.indexOf('>Ride to the trailhead<'))
    const ride = guide.slice(guide.indexOf('>Ride to the trailhead<'), guide.indexOf('>Tips for the crew<'))
    const horse = guide.slice(guide.indexOf('>Horse for a tough section<'), guide.indexOf('>Machu Picchu entrance<'))
    const entrance = guide.slice(guide.indexOf('>Machu Picchu entrance<'), guide.indexOf('>Salkantay community ticket<'))
    const gate = guide.slice(guide.indexOf('>Salkantay community ticket<'))

    expect(meal.indexOf('>Budget<')).toBeLessThan(meal.indexOf('>Mid-range<'))
    expect(meal.indexOf('>Mid-range<')).toBeLessThan(meal.indexOf('>Luxury<'))
    expect(meal).toContain('S/ 10.00 to 15.00')
    expect(meal).toContain('A plate at a small restaurant in a trail village such as Wayramachay.')
    expect(meal).toContain('S/ 25.00 to 55.00')
    expect(meal).toContain('A menú del día in Aguas Calientes: a starter, a main, and something sweet.')
    expect(meal).toContain('S/ 120.00 to 220.00')
    expect(meal).toContain('A three-course dinner at a better-known bistro in Aguas Calientes.')
    expect(meal).not.toContain('S/ 10.00 to 220.00')
    expect(meal).not.toContain('No luxury band')
    expect(meal).not.toContain('No budget band')

    expect(water).toContain('S/ 6.00 to 10.00')
    expect(water).toContain('A one-litre bottle at a camp or trail stall. Dearer than Cusco, and it adds up across the pass.')
    expect(water).not.toContain('>Budget<')

    expect(snack).toContain('S/ 1.00')
    expect(snack).not.toContain('S/ 1.00 to')
    expect(snack).toContain('A cereal bar from a Cusco corner shop. Buy it before Mollepata; trail stalls charge more.')
    expect(snack).not.toContain('>Budget<')

    expect(ride.indexOf('>Budget<')).toBeLessThan(ride.indexOf('>Mid-range<'))
    expect(ride).toContain('S/ 16.00 to 20.00')
    expect(ride).toContain('A colectivo from Cusco to Mollepata.')
    expect(ride).toContain('S/ 200.00 to 400.00')
    expect(ride).toContain('A private car or taxi from Cusco to the trailhead.')
    expect(ride.indexOf('>Mid-range<')).toBeLessThan(ride.indexOf('>Luxury<'))
    expect(ride).toContain('No luxury band for this item in Salkantay Trek')
    expect(ride).not.toContain('S/ 16.00 to 400.00')
    expect(ride).not.toContain('No budget band')

    expect(horse).toContain('S/ 80.00 to 100.00')
    expect(horse).toContain('Emergency horse or mule hire on the pass. Ask the guide before you need it.')
    expect(horse).not.toContain('>Budget<')

    expect(entrance).toContain('S/ 152.00 to 163.00')
    expect(entrance).toContain('Foreign adult standard circuit. The top of the range includes the 2026 conservation surcharge.')
    expect(entrance).not.toContain('>Budget<')

    expect(gate).toContain('S/ 20.00')
    expect(gate).not.toContain('S/ 20.00 to')
    expect(gate).toContain('Paid at the Mollepata checkpoint on the way in. The fee goes to the community.')
    expect(gate).not.toContain('>Budget<')

    expect(html.match(/"@type":"AggregateOffer"/g)).toHaveLength(11)
    expect(html).toContain(
      '"name":"Trail or Aguas Calientes meal (Budget) in Salkantay Trek","priceCurrency":"PEN","lowPrice":10,"highPrice":15,"description":"A plate at a small restaurant in a trail village such as Wayramachay."',
    )
    expect(html).toContain(
      '"name":"Trail or Aguas Calientes meal (Mid-range) in Salkantay Trek","priceCurrency":"PEN","lowPrice":25,"highPrice":55,"description":"A menú del día in Aguas Calientes: a starter, a main, and something sweet."',
    )
    expect(html).toContain(
      '"name":"Trail or Aguas Calientes meal (Luxury) in Salkantay Trek","priceCurrency":"PEN","lowPrice":120,"highPrice":220,"description":"A three-course dinner at a better-known bistro in Aguas Calientes."',
    )
    expect(html).toContain(
      '"name":"Ride to the trailhead (Budget) in Salkantay Trek","priceCurrency":"PEN","lowPrice":16,"highPrice":20,"description":"A colectivo from Cusco to Mollepata."',
    )
    expect(html).toContain(
      '"name":"Horse for a tough section in Salkantay Trek","priceCurrency":"PEN","lowPrice":80,"highPrice":100,"description":"Emergency horse or mule hire on the pass. Ask the guide before you need it."',
    )
    expect(html).toContain(
      '"name":"Salkantay community ticket in Salkantay Trek","priceCurrency":"PEN","lowPrice":20,"highPrice":20,"description":"Paid at the Mollepata checkpoint on the way in. The fee goes to the community."',
    )
  })
})
