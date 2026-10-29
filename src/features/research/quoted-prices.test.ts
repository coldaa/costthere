import { describe, expect, it } from 'vitest'
import { amountAppears, amountsMissingFromQuotedLines } from './quoted-prices'

describe('quoted lines cover the prices a run writes', () => {
  it('reads a price with a thousands separator or a decimal tail', () => {
    expect(amountAppears(6000, 'Bottled Water (12 oz) | Col$7,307.15 | 6,000.00-9,421.44')).toBe(true)
    expect(amountAppears(9421, 'Bottled Water (12 oz) | Col$7,307.15 | 6,000.00-9,421.44')).toBe(true)
    expect(amountAppears(4000, 'Buses de servicio básico de lunes a domingo - $4.000')).toBe(true)
    expect(amountAppears(3000, 'Coffee in Cartagena costs COP 3000–6000 where residents buy it, and COP 8000–15000')).toBe(
      true,
    )
    expect(amountAppears(15000, 'Coffee in Cartagena costs COP 3000–6000 where residents buy it, and COP 8000–15000')).toBe(
      true,
    )
  })

  it('rejects a shop band whose numbers are absent from the quoted line', () => {
    const quote = 'Bottled Water (12 oz) | Col$7,307.15 | 6,000.00-9,421.44'
    const draft = [
      {
        id: 'water',
        label: 'Bottled water',
        bands: [
          { name: 'budget' as const, low: 3495, high: 5100, buys: 'A 1.5 litre bottle from a neighbourhood shop.' },
          { name: 'mid-range' as const, low: 6000, high: 9421, buys: 'A small restaurant bottle.' },
        ],
      },
    ]

    expect(amountsMissingFromQuotedLines(draft, draft, [{ itemId: 'water', quotedLine: quote }])).toEqual([
      { itemId: 'water', amount: 3495 },
      { itemId: 'water', amount: 5100 },
    ])
  })

  it('leaves a kept current item out of the check', () => {
    const current = {
      id: 'lunch',
      label: 'Casual lunch',
      low: 18000,
      high: 24000,
      context: 'A set lunch in a local restaurant.',
    }
    const draft = [
      {
        id: 'lunch',
        label: 'Casual lunch',
        bands: [{ name: 'mid-range' as const, low: 12000, high: 15000, buys: 'A set lunch.' }],
      },
    ]

    expect(
      amountsMissingFromQuotedLines(draft, [current], [
        { itemId: 'lunch', quotedLine: 'A set lunch was listed at COP 14000.' },
      ]),
    ).toEqual([])
  })
})
