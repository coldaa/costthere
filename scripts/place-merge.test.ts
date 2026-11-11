import { describe, expect, it } from 'vitest'
import { checkFact, mergePlace } from './place-merge.mjs'
import { renderFacts } from './render-guides.mjs'

const fact = {
  topic: 'cash',
  text: 'The village 7-Eleven has an ATM that takes foreign cards.',
  sourceTitle: 'Nozawa guide',
  sourceUrl: 'https://example.com/nozawa',
  quotedLine: 'The 7-Eleven in the village has an ATM which accepts foreign cards.',
}

describe('fact check', () => {
  it('keeps a fact whose quote re-fetches and whose numbers come from the quote', () => {
    const result = checkFact(fact, `intro\n${fact.quotedLine}\nmore`, '2026-11-12')
    expect(result).toEqual({
      accepted: true,
      fact: {
        topic: 'cash',
        text: fact.text,
        source: { title: 'Nozawa guide', url: 'https://example.com/nozawa' },
        checked: '2026-11-12',
      },
    })
  })

  it('drops a fact whose quote is missing from the page', () => {
    const result = checkFact(fact, 'a different page', '2026-11-12')
    expect(result.accepted).toBe(false)
  })

  it('drops a fact whose sentence adds a number the quote does not have', () => {
    const result = checkFact({ ...fact, text: 'The 7-Eleven ATM charges ¥220 per withdrawal.' }, fact.quotedLine, '2026-11-12')
    expect(result).toMatchObject({ accepted: false })
    expect(result.problems?.join(' ')).toContain('220')
  })
})

describe('merging a deepening run', () => {
  const current = {
    slug: 'nozawa-onsen',
    name: 'Nozawa Onsen',
    kind: 'city',
    reviewDate: '2026-11',
    items: [
      { id: 'coffee', label: 'Coffee', low: 350, high: 500, context: 'A café coffee in the village' },
      { id: 'ski-pass', label: 'Adult day ski pass', low: 7800, high: 7800, context: 'Window price, regular season' },
    ],
    sources: [{ title: 'Old', url: 'https://example.com/old' }],
    answer: 'Kept answer.',
    expense: { text: 'Kept expense.', sources: [] },
  }

  it('keeps the current items and copy, replaces re-checked items and appends new ones', () => {
    const checked = {
      slug: 'nozawa-onsen',
      name: 'Nozawa Onsen',
      kind: 'city',
      reviewDate: '2026-11',
      items: [
        { id: 'ski-pass', label: 'Adult day ski pass', low: 7800, high: 7800, context: 'Window price, 2026–27' },
        { id: 'ski-rental', label: 'Ski hire, one day', low: 5000, high: 6500, context: 'Skis, boots and poles' },
      ],
      sources: [{ title: 'New', url: 'https://example.com/new' }],
      facts: [{ topic: 'cash', text: fact.text, source: { title: 'x', url: 'https://example.com/x' }, checked: '2026-11-12' }],
    }
    const merged = mergePlace(current, checked)
    expect(merged.items.map((item: { id: string }) => item.id)).toEqual(['coffee', 'ski-pass', 'ski-rental'])
    expect(merged.items[1].context).toBe('Window price, 2026–27')
    expect(merged.sources.map((source: { url: string }) => source.url)).toEqual([
      'https://example.com/old',
      'https://example.com/new',
    ])
    expect(merged.answer).toBe('Kept answer.')
    expect(merged.expense).toEqual(current.expense)
    expect(merged.facts).toHaveLength(1)
  })

  it('renders facts under a topic heading with their source and date', () => {
    const html = renderFacts({
      name: 'Nozawa Onsen',
      facts: [{ topic: 'cash', text: fact.text, source: { title: 'Nozawa guide', url: 'https://example.com/nozawa' }, checked: '2026-11-12' }],
    })
    expect(html).toContain('<h2>Cash, cards and ATMs in Nozawa Onsen</h2>')
    expect(html).toContain('Verified against <a href="https://example.com/nozawa"')
    expect(html).toContain('<time datetime="2026-11-12">12 Nov 2026</time>')
  })
})
