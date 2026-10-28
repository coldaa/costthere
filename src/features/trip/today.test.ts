import { describe, expect, it } from 'vitest'
import { country } from '../../data/catalogue'
import { todayInCountryTz } from './today'

describe('todayInCountryTz', () => {
  it('formats the calendar date in the country’s timezone', () => {
    const instant = new Date('2026-10-04T17:00:00.000Z')
    const colombia = country('colombia')
    if (!colombia) throw new Error('Colombia is not published')

    expect(todayInCountryTz(colombia, instant)).toBe('2026-10-04')
    expect(todayInCountryTz({ ...colombia, timezone: 'Asia/Tokyo' }, instant)).toBe('2026-10-05')
  })
})
