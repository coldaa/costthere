import { describe, expect, it } from 'vitest'
import type { PriceItem } from '../../data/price-guides/types'
import {
  DAILY_SPEND_STORAGE_KEY,
  MAX_QUANTITY,
  priceDay,
  readDailySpend,
  setQuantity,
  syncSpendToggles,
  toggleLine,
  writeDailySpend,
} from './daily-spend'

const items: PriceItem[] = [
  {
    id: 'coffee',
    label: 'Coffee',
    bands: [
      { name: 'budget', low: 3000, high: 6000, buys: 'A coffee in a neighbourhood spot.' },
      { name: 'mid-range', low: 8000, high: 15000, buys: 'A coffee in a tourist-area café.' },
    ],
  },
  { id: 'taxi', label: 'Short taxi', low: 12250, high: 18300, context: 'A one-neighbourhood hop.' },
]

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  }
}

describe('daily spend', () => {
  it('adds a band or a range once, and a second tap takes it off', () => {
    const one = toggleLine([], 'coffee', 'budget')
    const two = toggleLine(one, 'taxi', null)
    expect(two).toEqual([
      { item: 'coffee', band: 'budget', quantity: 1 },
      { item: 'taxi', band: null, quantity: 1 },
    ])
    expect(toggleLine(two, 'coffee', 'budget')).toEqual([{ item: 'taxi', band: null, quantity: 1 }])
  })

  it('keeps two bands of the same item as separate lines', () => {
    const lines = toggleLine(toggleLine([], 'coffee', 'budget'), 'coffee', 'mid-range')
    expect(lines).toHaveLength(2)
  })

  it('caps the quantity and drops a line at zero', () => {
    const lines = toggleLine([], 'coffee', 'budget')
    expect(setQuantity(lines, 'coffee', 'budget', 99)[0].quantity).toBe(MAX_QUANTITY)
    expect(setQuantity(lines, 'coffee', 'budget', 0)).toEqual([])
  })

  it('sums the lows and the highs, times each quantity', () => {
    const day = priceDay(
      [
        { item: 'coffee', band: 'budget', quantity: 2 },
        { item: 'taxi', band: null, quantity: 1 },
      ],
      items,
    )
    expect(day.low).toBe(2 * 3000 + 12250)
    expect(day.high).toBe(2 * 6000 + 18300)
    expect(day.lines.map((line) => line.label)).toEqual(['Coffee', 'Short taxi'])
  })

  it('leaves out a line the guide no longer prices', () => {
    const day = priceDay(
      [
        { item: 'coffee', band: 'luxury', quantity: 1 },
        { item: 'beer', band: 'budget', quantity: 1 },
        { item: 'taxi', band: 'budget', quantity: 1 },
      ],
      items,
    )
    expect(day).toEqual({ lines: [], low: 0, high: 0 })
  })

  it('stores each place separately and ignores a broken store', () => {
    const storage = memoryStorage()
    writeDailySpend('cartagena', [{ item: 'coffee', band: 'budget', quantity: 1 }], storage)
    writeDailySpend('bogota', [{ item: 'taxi', band: null, quantity: 3 }], storage)
    expect(readDailySpend('cartagena', storage)).toEqual([{ item: 'coffee', band: 'budget', quantity: 1 }])
    expect(readDailySpend('bogota', storage)).toEqual([{ item: 'taxi', band: null, quantity: 3 }])

    writeDailySpend('cartagena', [], storage)
    expect(JSON.parse(storage.data.get(DAILY_SPEND_STORAGE_KEY) ?? '{}')).not.toHaveProperty('cartagena')

    expect(readDailySpend('cartagena', memoryStorage({ [DAILY_SPEND_STORAGE_KEY]: 'not json' }))).toEqual([])
    expect(
      readDailySpend(
        'cartagena',
        memoryStorage({
          [DAILY_SPEND_STORAGE_KEY]: JSON.stringify({
            cartagena: [
              { item: 'coffee', band: 'premium', quantity: 1 },
              { item: 'taxi', band: null, quantity: 0 },
              { item: 'coffee', band: 'budget', quantity: 2 },
            ],
          }),
        }),
      ),
    ).toEqual([{ item: 'coffee', band: 'budget', quantity: 2 }])
  })

  it('marks the guide toggles that are in the day as pressed', () => {
    document.body.innerHTML = `
      <button class="spend-toggle" data-spend-item="coffee" data-spend-band="budget" aria-pressed="false"></button>
      <button class="spend-toggle" data-spend-item="coffee" data-spend-band="mid-range" aria-pressed="true"></button>
      <button class="spend-toggle" data-spend-item="taxi" aria-pressed="false"></button>`
    syncSpendToggles(document.body, [
      { item: 'coffee', band: 'budget', quantity: 1 },
      { item: 'taxi', band: null, quantity: 1 },
    ])
    expect([...document.querySelectorAll('button')].map((button) => button.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
      'true',
    ])
  })
})
