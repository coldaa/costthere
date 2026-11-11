import { describe, expect, it } from 'vitest'
import { demandRows, isNoise, seedsFor } from './demand-input.mjs'

describe('demand input', () => {
  it('seeds each place with price and how-much questions, without accents', () => {
    expect(seedsFor({ name: 'Bogotá', kind: 'city' })).toEqual(['bogota price', 'how much bogota'])
  })

  it('drops questions that are not a traveller money question', () => {
    expect(isNoise('is there a costco in cusco peru')).toBe(true)
    expect(isNoise('cartagena costa rica')).toBe(true)
    expect(isNoise('does osaka castle cost money')).toBe(false)
  })

  it('keeps one row per question, tagged with its place', () => {
    const place = { countrySlug: 'japan', slug: 'osaka' }
    const rows = demandRows(
      [
        { seed: 'osaka price', keyword: 'osaka castle price', best_rank: 2 },
        { seed: 'osaka price', keyword: 'osaka costco', best_rank: 1 },
        { seed: 'how much osaka', keyword: 'osaka castle price', best_rank: 3 },
      ],
      new Map([
        ['osaka price', place],
        ['how much osaka', place],
      ]),
    )
    expect(rows).toEqual([{ place: 'japan/osaka', keyword: 'osaka castle price', rank: 2, representative: true }])
  })
})
