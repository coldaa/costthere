import { describe, expect, it } from 'vitest'
import {
  escapeHtml,
  expenseRankSentences,
  guideItems,
  loadCatalogue,
  loadReferenceRates,
  placeLede,
  placeMetaDescription,
  placeTitle,
  placeYear,
  renderPlacePage,
  repoRoot,
  verifiedSentence,
  siteExpenseIndex,
} from '../../../scripts/render-guides.mjs'

const catalogue = loadCatalogue(repoRoot)
const BANDS = ['budget', 'mid-range', 'luxury'] as const
const BAND_LABEL = { budget: 'Budget', 'mid-range': 'Mid-range', luxury: 'Luxury' }

describe.each(catalogue.places.map((place) => [place.countrySlug, place.slug]))(
  '%s/%s place page',
  (countrySlug, slug) => {
    const country = catalogue.countries.find((entry) => entry.slug === countrySlug)
    const place = catalogue.places.find((entry) => entry.countrySlug === countrySlug && entry.slug === slug)
    if (!country || !place) throw new Error(`${countrySlug}/${slug} missing from catalogue`)

    const html = renderPlacePage({
      place,
      country,
      siblings: catalogue.places.filter((entry) => entry.countrySlug === countrySlug && entry.slug !== slug),
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '<script type="module" src="/assets/place.js"></script>',
    })
    const guideStart = html.indexOf(`aria-label="${escapeHtml(place.name)} price guide"`)
    const guideEnd = html.indexOf('id="converter-root"')
    const guide = html.slice(guideStart, guideEnd)
    const items = guideItems(place)
    const lede = placeLede(place, country)

    it('renders the catalogue copy, the source list, and the page shell', () => {
      const title = placeTitle(place, country)
      const description = placeMetaDescription(place, country)
      const sourcesNote = html.slice(html.indexOf('aria-label="Sources"'), html.indexOf('<ul class="sources">'))

      expect(html).toContain(`<title>${escapeHtml(title)}</title>`)
      expect(title).toContain(placeYear(place))
      expect(title).toContain(place.name)
      expect(description.length).toBeLessThanOrEqual(160)
      expect(description).not.toContain(country.currency)
      expect(html).toContain(`<meta name="description" content="${escapeHtml(description)}" />`)
      expect(html).toContain(`<meta property="og:description" content="${escapeHtml(description)}" />`)
      expect(html).toContain(`"description":${JSON.stringify(lede)}`)
      expect(html).toContain(`href="https://costthere.com/${country.slug}/${place.slug}"`)
      expect(sourcesNote).toContain(escapeHtml(verifiedSentence(place)))
      for (const source of place.sources) {
        expect(html).toContain(escapeHtml(source.title))
        expect(html).toContain(escapeHtml(source.url))
      }
      for (const priced of place.items.flatMap((item) => [item, ...('bands' in item ? item.bands : [])])) {
        if (!priced.source || !priced.checked) continue
        const verb = priced.check === 'hand-checked' ? 'Checked by hand against' : 'Verified against'
        expect(guide).toContain(`${verb} <a href="${escapeHtml(priced.source.url)}"`)
        expect(guide).toContain(`<time datetime="${priced.checked}">`)
      }
      if (place.answer) {
        const where = place.kind === 'trek' ? 'for' : 'in'
        expect(html).not.toContain(`Typical prices ${where} ${place.name}`)
      }
      if (place.brief) {
        const brief = escapeHtml(place.brief)
        expect(html.indexOf(escapeHtml(lede))).toBeLessThan(html.indexOf(brief))
        expect(html.indexOf(brief)).toBeLessThan(html.indexOf(`Use this page to judge a price in ${place.name}.`))
      }
      expect(html).toContain(
        `Use this page to judge a price in ${place.name}. The guide is a typical range in ${country.currencyName}, and the converter puts an amount into your home currency.`,
      )
      if (place.kind === 'city') expect(html).toContain('aria-label="Comparison"')
      else expect(html).not.toContain('aria-label="Comparison"')

      if (place.kind === 'city') {
        expect(html).toContain(`<h2 id="place-expense-heading">How expensive is ${escapeHtml(place.name)}?</h2>`)
        expect(html).toMatch(/Of the \d+ cities on CostThere, /)
        expect(html.match(/class="expense-meter-dot is-here"/g)?.length).toBe(1)
        if (place.expense) {
          expect(html).toContain(escapeHtml(place.expense.text))
          for (const source of place.expense.sources) expect(html).toContain(escapeHtml(source.url))
        }
      } else {
        expect(html).not.toContain('How expensive is')
      }

      expect(html).toContain('<span>CostThere</span></a>')
      expect(html).toContain('class="masthead home-masthead"')
      expect(html).toContain('class="home-menu-trigger"')
      expect(html).toContain('href="/trip">My Trips</a>')
      expect(html).toContain('href="/privacy">Privacy and cookies</a>')
      expect(html).toContain('src="/logo-mark.png"')
      expect(html).not.toContain('>Trip Money</a>')
      expect(html).not.toContain('| Trip Money')
      for (const listed of catalogue.countries) {
        expect(html).toContain(`href="/${listed.slug}">${listed.name} prices</a>`)
      }
      for (const sibling of catalogue.places.filter((entry) => entry.countrySlug === countrySlug && entry.slug !== slug)) {
        expect(html).toContain(`href="/${country.slug}/${sibling.slug}"`)
      }

      const pickerAt = html.indexOf('id="place-picker"')
      const converterHeading = html.indexOf('<h2>Currency converter</h2>')
      const sourcesAt = html.indexOf('aria-label="Sources"')
      expect(pickerAt).toBeGreaterThan(-1)
      expect(pickerAt).toBeLessThan(guideStart)
      expect(guideStart).toBeLessThan(converterHeading)
      expect(converterHeading).toBeLessThan(guideEnd)
      expect(sourcesAt).toBeGreaterThan(guideEnd)
      expect(html).toContain(`data-currency="${country.currency}"`)
      expect(html).toContain(`data-place="${place.slug}"`)
      expect(html).toContain('<p class="guide-note">Typical ranges, not a live menu.</p>')
      expect(html).toContain('src="/assets/place.js"')
      expect(html).toContain('https://static.cloudflareinsights.com/beacon.min.js')
      expect(html.toLowerCase()).not.toContain('live price')
      expect(html.toLowerCase()).not.toContain('will be charged')
      expect(html).not.toContain('noindex')
      expect(html).not.toMatch(/href="[^"]*\?currency/)
      expect(html).not.toContain('id="root"')
    })

    it('shows each item in catalogue order, with a band card or one range', () => {
      expect(guideStart).toBeGreaterThan(-1)
      if (place.groups?.length) {
        let headingAt = -1
        const tours = (group: { items: string[] }) => group.items.every((id) => id.startsWith('tour-'))
        for (const group of [...place.groups.filter((group) => !tours(group)), ...place.groups.filter(tours)]) {
          const next = guide.indexOf(`<h2>${escapeHtml(group.heading)}</h2>`, headingAt + 1)
          expect(next).toBeGreaterThan(headingAt)
          headingAt = next
        }
      }

      let itemAt = -1
      for (const item of items) {
        const next = guide.indexOf(`>${escapeHtml(item.label)}<`, itemAt + 1)
        expect(next).toBeGreaterThan(itemAt)
        itemAt = next
      }

      items.forEach((item, index) => {
        const start = guide.indexOf(`>${escapeHtml(item.label)}<`)
        const end =
          index + 1 < items.length
            ? guide.indexOf(`>${escapeHtml(items[index + 1].label)}<`, start + 1)
            : guide.length
        const slice = guide.slice(start, end)
        if (item.bands) {
          let markerAt = -1
          const shown = item.bands.map((band) => shownRange(band.low, band.high, country))
          for (const name of BANDS) {
            const band = item.bands.find((entry) => entry.name === name)
            const marker = band
              ? `>${BAND_LABEL[name]}<`
              : `No ${name} band for this item in ${place.name}`
            const next = slice.indexOf(marker, markerAt + 1)
            expect(next).toBeGreaterThan(markerAt)
            markerAt = next
            if (!band) continue
            expect(slice).toContain(shownRange(band.low, band.high, country))
            expect(slice).toContain(`data-low="${band.low}" data-high="${band.high}"`)
            expect(slice).toContain(escapeHtml(band.buys))
          }
          const collapsed = shownRange(
            Math.min(...item.bands.map((band) => band.low)),
            Math.max(...item.bands.map((band) => band.high)),
            country,
          )
          if (!shown.includes(collapsed)) expect(slice).not.toContain(collapsed)
          return
        }
        expect(slice).toContain(shownRange(item.low, item.high, country))
        expect(slice).toContain(`data-low="${item.low}" data-high="${item.high}"`)
        expect(slice).toContain(escapeHtml(item.context))
        expect(slice).not.toContain('>Budget<')
      })

      const toggles = [...guide.matchAll(/data-spend-item="([^"]+)"(?: data-spend-band="([^"]+)")?/g)].map(
        ([, item, band]) => `${item}:${band ?? ''}`,
      )
      expect(toggles).toEqual(
        items.flatMap((item) =>
          item.bands
            ? BANDS.filter((name) => item.bands.some((band) => band.name === name)).map((name) => `${item.id}:${name}`)
            : [`${item.id}:`],
        ),
      )
      expect(html.indexOf('id="daily-spend"')).toBeGreaterThan(html.indexOf('Typical ranges, not a live menu.'))
      expect(html.indexOf('id="daily-spend"')).toBeLessThan(html.indexOf('<h2>Currency converter</h2>'))

      const offers = pageOffers(html)
      expect(offers).toEqual(
        items.flatMap((item) =>
          item.bands
            ? BANDS.flatMap((name) => {
                const band = item.bands.find((entry) => entry.name === name)
                return band
                  ? [
                      {
                        name: `${item.label} (${BAND_LABEL[name]}) in ${place.name}`,
                        priceCurrency: country.currency,
                        lowPrice: band.low,
                        highPrice: band.high,
                        description: band.buys,
                      },
                    ]
                  : []
              })
            : [
                {
                  name: `${item.label} in ${place.name}`,
                  priceCurrency: country.currency,
                  lowPrice: item.low,
                  highPrice: item.high,
                  description: item.context,
                },
              ],
        ),
      )
    })
  },
)

describe('site expense ranking', () => {
  const rates = loadReferenceRates(repoRoot)
  const ranking = siteExpenseIndex(catalogue, rates)
  const cities = catalogue.places.filter((place) => place.kind === 'city')

  it('ranks every city once, dearest first', () => {
    expect(ranking.map((row) => row.rank)).toEqual(cities.map((_, index) => index + 1))
    for (let index = 1; index < ranking.length; index += 1) {
      expect(ranking[index - 1].index).toBeGreaterThanOrEqual(ranking[index].index)
    }
  })

  it('names the cheapest and dearest at the ends', () => {
    const [first] = expenseRankSentences(ranking[0].city, ranking)
    const [last] = expenseRankSentences(ranking.at(-1)!.city, ranking)
    expect(first).toContain('is the most expensive for everyday spending')
    expect(last).toContain('is the cheapest for everyday spending')
  })

  it('says which items a partial guide is compared on', () => {
    const partial = ranking.find((row) => row.ids.length < 4)
    if (!partial) return
    expect(expenseRankSentences(partial.city, ranking)[0]).toContain('the everyday items its guide prices')
  })

  it('reads reference rates for every catalogue currency', () => {
    for (const country of catalogue.countries) expect(rates[country.currency]).toBeGreaterThan(0)
  })
})

function shownAmount(value: number, country: { symbol: string; minorUnits: number }) {
  const formatted = new Intl.NumberFormat('en-GB', {
    minimumFractionDigits: country.minorUnits,
    maximumFractionDigits: country.minorUnits,
  }).format(value)
  return `${country.symbol} ${formatted}`
}

function shownRange(low: number, high: number, country: { symbol: string; minorUnits: number }) {
  if (low === high) return shownAmount(low, country)
  const highText = shownAmount(high, country)
  const prefix = `${country.symbol} `
  return `${shownAmount(low, country)} to ${highText.startsWith(prefix) ? highText.slice(prefix.length) : highText}`
}

function pageOffers(html: string) {
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  for (const match of scripts) {
    const data = JSON.parse(match[1]) as {
      mainEntity?: { itemListElement?: Array<{ item: Record<string, unknown> }> }
    }
    if (!data.mainEntity?.itemListElement) continue
    return data.mainEntity.itemListElement.map((entry) => {
      const { '@type': _type, ...offer } = entry.item
      return offer
    })
  }
  throw new Error('Place page has no offer list')
}
