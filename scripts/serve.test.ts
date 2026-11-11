import { describe, expect, it } from 'vitest'
import { redirectTarget } from './serve.mjs'

describe('host redirect', () => {
  it('sends the Railway host to costthere.com with the same path', () => {
    expect(redirectTarget('trip-money.up.railway.app', '/colombia/medellin?x=1')).toBe(
      'https://costthere.com/colombia/medellin?x=1',
    )
    expect(redirectTarget('TRIP-MONEY.UP.RAILWAY.APP:443', '/')).toBe('https://costthere.com/')
  })

  it('leaves costthere.com and local hosts alone', () => {
    expect(redirectTarget('costthere.com', '/peru')).toBeNull()
    expect(redirectTarget('localhost:3000', '/peru')).toBeNull()
    expect(redirectTarget(undefined, '/')).toBeNull()
  })
})
