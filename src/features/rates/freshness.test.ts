import { describe, expect, it } from 'vitest'
import { formatRateDate, freshnessCopy } from './freshness'

describe('formatRateDate', () => {
  it('shows day and month without the year', () => {
    expect(formatRateDate('2026-09-14')).toBe('14 Sept')
  })
})

describe('freshnessCopy', () => {
  it('keeps the live rate line to the date only', () => {
    expect(freshnessCopy('live', 'network', '2026-09-14')).toBe('Rate from 14 Sept.')
  })
})
