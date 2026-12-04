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
        checked: '2026-12-05',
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
    expect(latestCheck(place)).toBe('2026-12-05')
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
