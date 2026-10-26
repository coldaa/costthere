import { describe, expect, it } from 'vitest'
import {
  formatGbp,
  formatLocal,
  gbpToLocal,
  localToGbp,
  parseAmount,
} from './conversion'

describe('gbpToLocal', () => {
  it('rounds Colombian pesos to whole pesos', () => {
    expect(gbpToLocal(10, 4172.8, 'COP')).toBe(41728)
    expect(gbpToLocal(1.25, 4172.8, 'COP')).toBe(5216)
  })

  it('keeps Peruvian soles to two decimals', () => {
    expect(gbpToLocal(10, 4.5528, 'PEN')).toBe(45.53)
  })
})

describe('localToGbp', () => {
  it('converts pesos back to pounds at two decimals', () => {
    expect(localToGbp(41728, 4172.8)).toBe(10)
  })

  it('converts soles back to pounds at two decimals', () => {
    expect(localToGbp(45.53, 4.5528)).toBe(10)
  })
})

describe('parseAmount', () => {
  it('accepts commas and spaces', () => {
    expect(parseAmount('1,250.50')).toBe(1250.5)
    expect(parseAmount('12 000')).toBe(12000)
  })

  it('returns null for empty or invalid input', () => {
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
  })
})

describe('formatting', () => {
  it('formats GBP with two decimals and a pound sign', () => {
    expect(formatGbp(10)).toBe('£10.00')
    expect(formatGbp(1250.5)).toBe('£1,250.50')
  })

  it('formats COP without decimals and PEN with two', () => {
    expect(formatLocal(41728, 'COP')).toBe('COP 41,728')
    expect(formatLocal(45.53, 'PEN')).toBe('S/ 45.53')
  })
})
