import { describe, expect, it } from 'vitest'
import { redirectTarget, trailingSlashTarget } from './serve.mjs'

describe('trailing slash redirect', () => {
  it('drops the trailing slash and keeps the query', () => {
    expect(trailingSlashTarget('/colombia/bogota/')).toBe('/colombia/bogota')
    expect(trailingSlashTarget('/peru//?ref=x')).toBe('/peru?ref=x')
  })

  it('leaves the root and slashless paths alone', () => {
    expect(trailingSlashTarget('/')).toBeNull()
    expect(trailingSlashTarget('/?ref=x')).toBeNull()
    expect(trailingSlashTarget('/colombia/bogota')).toBeNull()
  })

  // A Location of //evil.com or /\evil.com is read by browsers as another site.
  it('never redirects to another site', () => {
    expect(trailingSlashTarget('//evil.example/')).toBe('/evil.example')
    expect(trailingSlashTarget('///evil.example/x/?a=1')).toBe('/evil.example/x?a=1')
    expect(trailingSlashTarget('/\\evil.example/')).toBe('/evil.example')
    expect(trailingSlashTarget('/\\/evil.example/')).toBe('/evil.example')
  })
})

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
