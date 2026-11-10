import { afterEach, describe, expect, it } from 'vitest'
import { todayOnThisPhone } from './today'

const originalTz = process.env.TZ

afterEach(() => {
  process.env.TZ = originalTz
})

describe('todayOnThisPhone', () => {
  it('uses the phone’s own calendar day either side of UTC midnight', () => {
    const justAfterUtcMidnight = new Date('2026-12-09T00:30:00.000Z')

    process.env.TZ = 'America/Lima'
    expect(todayOnThisPhone(justAfterUtcMidnight)).toBe('2026-12-08')

    process.env.TZ = 'Asia/Tokyo'
    expect(todayOnThisPhone(justAfterUtcMidnight)).toBe('2026-12-09')
  })
})
