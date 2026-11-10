import { describe, expect, it } from 'vitest'
import { countries } from '../../data/catalogue'
import { countryHubPattern, isLandingPath } from '../../../scripts/surface.mjs'
import { COUNTRY_HUB_PATH, PLACE_PAGE_PATH, STATIC_FILE_PATH, TRIP_PATH } from './place-path'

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

  it('keeps /trip on the app shell and the landing page on /', () => {
    expect(PLACE_PAGE_PATH.test('/trip')).toBe(false)
    expect(PLACE_PAGE_PATH.test('/trip?stops=bogota.2026-11-01.2026-11-04')).toBe(false)
    expect(PLACE_PAGE_PATH.test('/colombia/trip')).toBe(true)
    expect(TRIP_PATH.test('/trip')).toBe(true)
    expect(TRIP_PATH.test('/trip?stops=bogota.2026-11-01.2026-11-04')).toBe(true)
    expect(TRIP_PATH.test('/trip/')).toBe(true)
    expect(TRIP_PATH.test('/trip/new')).toBe(true)
    expect(TRIP_PATH.test('/trip/new?start=cusco')).toBe(true)
    expect(TRIP_PATH.test('/trip/old')).toBe(false)
    expect(TRIP_PATH.test('/')).toBe(false)
    expect(TRIP_PATH.test('/japan')).toBe(false)
    expect(COUNTRY_HUB_PATH.test('/trip')).toBe(false)
  })

  it('matches the published country hubs and leaves unpublished paths as a 404', () => {
    for (const country of countries()) {
      expect(COUNTRY_HUB_PATH.test(`/${country.slug}`)).toBe(true)
      expect(COUNTRY_HUB_PATH.test(`/${country.slug}/`)).toBe(true)
      expect(isLandingPath(`/${country.slug}`)).toBe(false)
    }
    expect(COUNTRY_HUB_PATH.test('/colombia?x=1')).toBe(true)
    expect(COUNTRY_HUB_PATH.test('/japan')).toBe(true)
    expect(COUNTRY_HUB_PATH.test('/france')).toBe(false)
    expect(COUNTRY_HUB_PATH.test('/colombia/bogota')).toBe(false)
    expect(countryHubPattern(['france']).test('/france')).toBe(true)
    expect(isLandingPath('/')).toBe(true)
    expect(isLandingPath('/france')).toBe(false)
    expect(isLandingPath('/trip')).toBe(false)
    expect(isLandingPath('/@react-refresh')).toBe(false)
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
