import { describe, expect, it } from 'vitest'
import { loadCatalogue, renderPlacePage, repoRoot } from '../../../scripts/render-guides.mjs'

describe('Salkantay place page', () => {
  const catalogue = loadCatalogue(repoRoot)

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
})
