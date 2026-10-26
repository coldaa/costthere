import { describe, expect, it } from 'vitest'
import { PLACE_PAGE_PATH, STATIC_FILE_PATH } from './place-path'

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

  it('matches static files so the service worker leaves them alone', () => {
    expect(STATIC_FILE_PATH.test('/robots.txt')).toBe(true)
    expect(STATIC_FILE_PATH.test('/sitemap.xml')).toBe(true)
    expect(STATIC_FILE_PATH.test('/manifest.webmanifest')).toBe(true)
    expect(STATIC_FILE_PATH.test('/favicon.png')).toBe(true)
    expect(STATIC_FILE_PATH.test('/colombia')).toBe(false)
    expect(STATIC_FILE_PATH.test('/colombia/bogota')).toBe(false)
    expect(STATIC_FILE_PATH.test('/')).toBe(false)
  })
})
