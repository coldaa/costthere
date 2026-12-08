import { describe, expect, it } from 'vitest'
import {
  escapeHtml,
  latestCheck,
  loadCatalogue,
  renderPlacePage,
  repoRoot,
  validateCatalogue,
  verifiedSentence,
} from '../../../scripts/render-guides.mjs'

const catalogue = loadCatalogue(repoRoot)
const japan = catalogue.countries.find((country) => country.slug === 'japan')
const hakuba = catalogue.places.find((place) => place.slug === 'hakuba')
if (!japan || !hakuba) throw new Error('Hakuba is missing from the catalogue')

const focaccino = { title: 'Focaccino, Hakuba (official site)', url: 'https://www.focaccinohakuba.com/' }
const calico = { title: 'Calico, Hakuba: Nagano Komachi', url: 'https://www.web-komachi.com/?p=146680' }

function bandSourcedLunch(overrides: Record<string, unknown> = {}) {
  return {
    id: 'lunch',
    label: 'Casual lunch',
    bands: [
      {
        name: 'budget',
        low: 700,
        high: 1000,
        buys: 'Focaccia at Focaccino, the counter by JR Hakuba Station.',
        source: focaccino,
        checked: '2026-12-04',
        check: 'verified',
        searchChecked: true,
      },
      {
        name: 'mid-range',
        low: 1700,
        high: 1900,
        buys: 'A burger at Calico in Echoland.',
        source: calico,
        checked: '2027-01-05',
        check: 'hand-checked',
        searchChecked: true,
      },
    ],
    ...overrides,
  }
}

function withLunch(lunch: Record<string, unknown>) {
  const place = { ...hakuba, items: hakuba!.items.map((item: { id: string }) => (item.id === 'lunch' ? lunch : item)) }
  return { ...catalogue, places: catalogue.places.map((entry) => (entry === hakuba ? place : entry)), place }
}

describe('a band with its own source', () => {
  it('names each band’s source and check date inside that band', () => {
    const { place } = withLunch(bandSourcedLunch())
    const html = renderPlacePage({
      place,
      country: japan,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '',
    })
    const budget = html.slice(html.indexOf('guide-band guide-band-budget'), html.indexOf('guide-band guide-band-mid'))
    const mid = html.slice(html.indexOf('guide-band guide-band-mid'), html.indexOf('guide-band guide-band-missing'))
    expect(budget).toContain(`Verified against <a href="${escapeHtml(focaccino.url)}"`)
    expect(budget).toContain('<time datetime="2026-12-04">4 Dec 2026</time>')
    expect(budget).not.toContain(calico.url)
    expect(mid).toContain(`Checked by hand against <a href="${escapeHtml(calico.url)}"`)
  })

  it('counts a band-sourced item as checked, and dates the page by its newest band', () => {
    const { place } = withLunch(bandSourcedLunch())
    const untraced = place.items.filter((item: { source?: unknown; bands?: unknown }) => !item.source && !item.bands).length
    expect(untraced).toBe(0)
    expect(verifiedSentence(place)).not.toContain('not been through that check yet')
    expect(latestCheck(place)).toBe('2027-01-05')
  })

  it('counts the item as unchecked when one band has no source', () => {
    const lunch = bandSourcedLunch()
    const [budget, mid] = lunch.bands
    const { place } = withLunch({ ...lunch, bands: [budget, { ...mid, source: undefined, checked: undefined }] })
    expect(verifiedSentence(place)).toContain('One price has not been through that check yet.')
  })

  it('accepts band sources and refuses one without an https source or a check date', () => {
    expect(() => validateCatalogue(withLunch(bandSourcedLunch()))).not.toThrow()
    const lunch = bandSourcedLunch()
    const [budget, mid] = lunch.bands
    expect(() =>
      validateCatalogue(withLunch({ ...lunch, bands: [{ ...budget, source: { title: 'x', url: 'http://x' } }, mid] })),
    ).toThrow('japan/hakuba lunch budget has a source without an https URL')
    expect(() => validateCatalogue(withLunch({ ...lunch, bands: [{ ...budget, checked: undefined }, mid] }))).toThrow(
      'japan/hakuba lunch budget has a source without a check date',
    )
    expect(() => validateCatalogue(withLunch({ ...lunch, source: focaccino, checked: '2026-12-04' }))).toThrow(
      'japan/hakuba lunch has a source on the item and on its bands',
    )
  })
})

const sora8 = { title: 'Hakuba SORA 8 menu (official site)', url: 'https://hakubasora8.com/' }
const goldys = { title: "Cafe & Pub Goldy's, Hakuba (official site)", url: 'https://goldyshakuba.com/' }

// A band set from several restaurants carries each as a point (ADR 0013).
function pointedLunch(points = [
  { source: focaccino, low: 700, high: 1000, checked: '2026-12-04', check: 'verified' },
  { source: sora8, low: 1000, high: 1800, checked: '2026-12-07', check: 'verified' },
]) {
  const lunch = bandSourcedLunch()
  const [budget, mid] = lunch.bands
  const { source: _source, checked: _checked, check: _check, searchChecked: _searched, ...rest } = budget
  return { ...lunch, bands: [{ ...rest, low: 700, high: 1800, buys: 'Focaccia at Focaccino, or a margherita at SORA 8.', points }, mid] }
}

describe('a band set from several restaurants', () => {
  it('names every restaurant it spans, with its price, inside the band', () => {
    const { place } = withLunch(pointedLunch())
    const html = renderPlacePage({
      place,
      country: japan,
      siblings: [],
      siteUrl: 'https://costthere.com',
      stylesheetHref: '/assets/index.css',
      converterTags: '',
    })
    const budget = html.slice(html.indexOf('guide-band guide-band-budget'), html.indexOf('guide-band guide-band-mid'))
    expect(budget).toContain(`<a href="${escapeHtml(focaccino.url)}"`)
    expect(budget).toContain(`<a href="${escapeHtml(sora8.url)}"`)
    expect(budget).toContain('¥ 700 to 1,000')
    expect(budget).toContain('¥ 1,000 to 1,800')
    expect(budget).toContain('<time datetime="2026-12-07">7 Dec 2026</time>')
  })

  it('counts the band as checked and dates it by its newest point', () => {
    const { place } = withLunch(pointedLunch())
    expect(verifiedSentence(place)).not.toContain('not been through that check yet')
    expect(latestCheck({ ...place, items: [place.items.find((item: { id: string }) => item.id === 'lunch')] })).toBe('2027-01-05')
    const onlyPoints = { ...place, items: [{ ...pointedLunch(), bands: [pointedLunch().bands[0]] }] }
    expect(latestCheck(onlyPoints)).toBe('2026-12-07')
  })

  it('accepts points whose span is the band, and refuses one that is not', () => {
    expect(() => validateCatalogue(withLunch(pointedLunch()))).not.toThrow()
    expect(() =>
      validateCatalogue(withLunch(pointedLunch([{ source: focaccino, low: 700, high: 1000, checked: '2026-12-04', check: 'verified' }, { source: goldys, low: 2600, high: 2600, checked: '2026-12-07', check: 'verified' }]))),
    ).toThrow('japan/hakuba lunch budget runs 700 to 1800, not the 700 to 2600 its points span')
    expect(() =>
      validateCatalogue(withLunch(pointedLunch([{ source: focaccino, low: 700, high: 1800, checked: '2026-12-04', check: 'verified' }]))),
    ).toThrow('japan/hakuba lunch budget has one point')
    expect(() =>
      validateCatalogue(withLunch(pointedLunch([{ source: { title: 'x', url: 'http://x' }, low: 700, high: 1000, checked: '2026-12-04', check: 'verified' }, { source: sora8, low: 1000, high: 1800, checked: '', check: 'verified' }]))),
    ).toThrow(/a point without an https URL[\s\S]*a point without a check date/)
    const lunch = pointedLunch()
    expect(() =>
      validateCatalogue(withLunch({ ...lunch, bands: [{ ...lunch.bands[0], source: focaccino, checked: '2026-12-04' }, lunch.bands[1]] })),
    ).toThrow('japan/hakuba lunch budget has a source and points')
  })
})
