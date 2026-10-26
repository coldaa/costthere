import { describe, expect, it } from 'vitest'
import { PLACE_PAGE_PATH } from './place-path'

describe('place page paths', () => {
  it('matches a place URL so the service worker leaves it alone', () => {
    expect(PLACE_PAGE_PATH.test('/colombia/bogota')).toBe(true)
    expect(PLACE_PAGE_PATH.test('/colombia/bogota/')).toBe(true)
    expect(PLACE_PAGE_PATH.test('/colombia/bogota?currency=usd')).toBe(true)
    expect(PLACE_PAGE_PATH.test('/peru/salkantay')).toBe(true)
  })

  it('leaves the converter routes to the app shell', () => {
    expect(PLACE_PAGE_PATH.test('/')).toBe(false)
    expect(PLACE_PAGE_PATH.test('/colombia')).toBe(false)
    expect(PLACE_PAGE_PATH.test('/peru')).toBe(false)
    expect(PLACE_PAGE_PATH.test('/colombia/bogota/extra')).toBe(false)
  })
})
