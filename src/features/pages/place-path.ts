import { countries } from '../../data/catalogue'
import { countryHubPattern } from '../../../scripts/surface.mjs'

/** Two-segment place pages, including an optional query string. The app shell must not claim them. */
export const PLACE_PAGE_PATH = /^\/[^/]+\/[^/]+\/?(?:\?|$)/

/** Published country hubs stay on the app shell. */
export const COUNTRY_HUB_PATH = countryHubPattern(countries().map((country) => country.slug))

/** The trip document and the page that plans a new trip. Claimed before the landing page. */
export const TRIP_PATH = /^\/trip(?:\/new)?\/?(?:\?|$)/

/** The landing page only. Unknown paths are a 404, not this. */
export const LANDING_PATH = /^\/(?:\?|$)/

/** Files with an extension. The app shell must not claim them. */
export const STATIC_FILE_PATH = /\/[^/?]+\.[^/]+(?:\?|$)/
