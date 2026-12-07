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

describe('a band quoted from its own page', () => {
  const draft = [
    {
      id: 'lunch',
      label: 'Casual lunch',
      bands: [
        { name: 'budget' as const, low: 700, high: 1000, buys: 'Focaccia at Focaccino.' },
        { name: 'mid-range' as const, low: 1700, high: 1900, buys: 'A burger at Calico.' },
      ],
    },
  ]

  it('checks each band only against its own quoted line', () => {
    const quotes = [
      { itemId: 'lunch', band: 'budget' as const, quotedLine: 'Margherita ¥700 … Bologna Sausage & Mozzarella ¥1,000' },
      { itemId: 'lunch', band: 'mid-range' as const, quotedLine: 'ダブルダウン 1,900円 スマッシュファラフェルバーガー 1,700円' },
    ]
    expect(amountsMissingFromQuotedLines(draft, draft, quotes)).toEqual([])
  })

  it('does not let one band borrow an amount from another band’s page', () => {
    const quotes = [
      { itemId: 'lunch', band: 'budget' as const, quotedLine: 'Margherita ¥700, and a burger elsewhere at 1,900円' },
      { itemId: 'lunch', band: 'mid-range' as const, quotedLine: 'ダブルダウン 1,900円 Bologna ¥1,000 スマッシュファラフェルバーガー 1,700円' },
    ]
    expect(amountsMissingFromQuotedLines(draft, draft, quotes)).toEqual([{ itemId: 'lunch', amount: 1000 }])
  })
})

describe('a band set from several restaurants', () => {
  const draft = [
    {
      id: 'lunch',
      label: 'Casual lunch',
      bands: [
        { name: 'budget' as const, low: 700, high: 1800, buys: 'Focaccia or a margherita.' },
        { name: 'mid-range' as const, low: 1700, high: 1900, buys: 'A burger at Calico.' },
      ],
    },
  ]
  const mid = { itemId: 'lunch', band: 'mid-range' as const, quotedLine: 'ダブルダウン 1,900円 スマッシュ 1,700円' }

  it('checks each point against its own line, and the band against the span of its points', () => {
    const quotes = [
      { itemId: 'lunch', band: 'budget' as const, low: 700, high: 1000, quotedLine: 'Margherita ¥700 … Bologna ¥1,000' },
      { itemId: 'lunch', band: 'budget' as const, low: 1000, high: 1800, quotedLine: 'マルゲリータ L ¥1,800\nS ¥1,000' },
      mid,
    ]
    expect(amountsMissingFromQuotedLines(draft, draft, quotes)).toEqual([])
  })

  it('does not let a point borrow an amount from another point', () => {
    const quotes = [
      { itemId: 'lunch', band: 'budget' as const, low: 700, high: 1800, quotedLine: 'Margherita ¥700 … Bologna ¥1,000' },
      { itemId: 'lunch', band: 'budget' as const, low: 1000, high: 1800, quotedLine: 'マルゲリータ L ¥1,800\nS ¥1,000' },
      mid,
    ]
    expect(amountsMissingFromQuotedLines(draft, draft, quotes)).toEqual([{ itemId: 'lunch', amount: 1800 }])
  })

  it('refuses a band that is not the span of its points, or a point without its own price', () => {
    const narrow = [
      { itemId: 'lunch', band: 'budget' as const, low: 700, high: 1000, quotedLine: 'Margherita ¥700 … Bologna ¥1,000' },
      { itemId: 'lunch', band: 'budget' as const, low: 1000, high: 1500, quotedLine: 'マルゲリータ M ¥1,500\nS ¥1,000 L ¥1,800' },
      mid,
    ]
    expect(amountsMissingFromQuotedLines(draft, draft, narrow)).toEqual([{ itemId: 'lunch', amount: 1800 }])
    const unpriced = [
      { itemId: 'lunch', band: 'budget' as const, quotedLine: 'Margherita ¥700 … Bologna ¥1,000' },
      { itemId: 'lunch', band: 'budget' as const, low: 1000, high: 1800, quotedLine: 'マルゲリータ L ¥1,800\nS ¥1,000' },
      mid,
    ]
    expect(amountsMissingFromQuotedLines(draft, draft, unpriced)).toEqual([
      { itemId: 'lunch', amount: 700 },
      { itemId: 'lunch', amount: 1800 },
    ])
  })
})
