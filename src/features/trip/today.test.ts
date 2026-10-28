import { describe, expect, it } from 'vitest'
import { todayInTripTz } from './today'

describe('todayInTripTz', () => {
  it('formats the trip-timezone calendar date as YYYY-MM-DD', () => {
    const noonBogota = new Date('2026-10-04T17:00:00.000Z')
    expect(todayInTripTz(noonBogota)).toBe('2026-10-04')
  })
})
