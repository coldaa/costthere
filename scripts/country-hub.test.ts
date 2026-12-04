import { describe, expect, it } from 'vitest'
import { countryHubSections, formatUsd } from './country-hub.mjs'
import { siteExpenseIndex } from './price-index.mjs'

const country = { slug: 'testland', name: 'Testland', currency: 'TST', currencyName: 'test dollar', symbol: 'T$', minorUnits: 0 }
const rates = { USD: 1, TST: 100 }
const amount = (text: string) => text.replace(/T\$ /g, 'T$ ')

const item = (id: string, low: number, high = low, extra: Record<string, unknown> = {}) => ({ id, label: id, low, high, ...extra })
const place = (slug: string, name: string, items: unknown[], kind = 'city') => ({ slug, name, kind, countrySlug: 'testland', items })

const cheap = place('cheap', 'Cheapville', [
  item('coffee', 100),
  item('lunch', 1000),
  item('beer', 300),
  item('dinner', 2000),
  item('water', 50, 50, { label: 'Bottled water' }),
])
const dear = place('dear', 'Dearton', [
  item('coffee', 300),
  item('lunch', 1500, 2500),
  item('beer', 600),
  item('dinner', 5000),
  item('water', 80, 80, { label: 'Filtered water' }),
])
const resort = place('resort', 'Snowfield', [
  item('coffee', 400),
  item('lunch', 1500),
  item('ski-pass', 8000, 8000, { context: 'Adult one-day lift pass, 2026–27 season' }),
  item('ski-rental', 5000),
])
const trek = place('trek', 'Long Walk', [item('meal', 900)], 'trek')
const places = [cheap, dear, resort, trek]

function sections(list = places) {
  const ranking = siteExpenseIndex({ countries: [country], places: list }, rates)
  return countryHubSections(country, list, { ranking, rates, rateDate: '2026-10-27' })
}

describe('country hub sections', () => {
  it('formats dollars with cents for small amounts and whole dollars from twenty', () => {
    expect(formatUsd(3.244)).toBe('US$3.24')
    expect(formatUsd(29.4)).toBe('US$29')
  })

  it('answers what a meal costs, in local currency with dollars beside it, and names the cheapest and dearest places', () => {
    const { answer } = sections()
    expect(answer).toContain(
      amount(
        'Averaged across 3 Testland price guides, a meal out costs about T$ 1,500 (US$15.00) for a casual lunch and T$ 3,500 (US$35) for a typical dinner. A coffee is about T$ 267 (US$2.67) and a local beer about T$ 450 (US$4.50).',
      ),
    )
    expect(answer).toContain(
      '<a href="/testland/cheap">Cheapville</a> is the cheapest place in Testland for everyday spending and <a href="/testland/dear">Dearton</a> the most expensive.',
    )
    expect(answer).not.toContain('Long Walk')
  })

  it('lists each food item with its average, its dated dollar figure and the guides at either end', () => {
    const { prices } = sections()
    expect(prices).toContain('<h2 id="country-prices-heading">Food and drink prices in Testland</h2>')
    expect(prices.indexOf('Casual lunch')).toBeLessThan(prices.indexOf('Coffee'))
    expect(prices).toContain('<span>Average of 2 guides</span>')
    expect(prices).toContain(
      amount('From T$ 2,000 in <a href="/testland/cheap">Cheapville</a> to T$ 5,000 in <a href="/testland/dear">Dearton</a>.'),
    )
    // Filtered water is not bottled water, so only Cheapville prices it.
    expect(prices).toContain('Priced in <a href="/testland/cheap">Cheapville</a> only.')
    expect(prices).toContain('Dollars at the mid-market rate of 27 Oct 2026.')
  })

  it('orders places cheapest first against the country average, with the prices the order rests on', () => {
    const { comparison } = sections()
    expect(comparison).toContain('Cheapest to most expensive places in Testland')
    expect(comparison.indexOf('Cheapville')).toBeLessThan(comparison.indexOf('Snowfield'))
    expect(comparison.indexOf('Snowfield')).toBeLessThan(comparison.indexOf('Dearton'))
    expect(comparison).toMatch(/Cheapville<\/a><span>\d+% below<\/span>/)
    expect(comparison).toMatch(/Dearton<\/a><span>\d+% above<\/span>/)
    expect(comparison).toContain(amount('<span>Coffee T$ 100</span> · <span>lunch T$ 1,000</span>'))
    expect(comparison).toContain('class="country-compare-fill is-below" style="right:50%;width:')
    expect(comparison).not.toContain('Long Walk')
  })

  it('compares ski resorts by day pass, and leaves the section out where there are none', () => {
    const { skiResorts } = sections()
    expect(skiResorts).toContain('<h2 id="country-ski-heading">Ski resorts in Testland</h2>')
    expect(skiResorts).toContain(amount('An adult day lift pass at <a href="/testland/resort">Snowfield</a> costs T$ 8,000 (US$80).'))
    expect(skiResorts).toContain('<span>Ski hire, one day</span>')
    expect(skiResorts).not.toContain('Child day pass')
    expect(skiResorts).toContain('Adult one-day lift pass, 2026–27 season')
    expect(sections([cheap, dear]).skiResorts).toBe('')
  })

  it('leaves out the comparison when a country has one ranked place', () => {
    expect(sections([cheap]).comparison).toBe('')
    expect(sections([cheap]).answer).not.toContain('cheapest place')
  })
})
