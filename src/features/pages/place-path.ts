/** Two-segment place pages, including an optional query string. The app shell must not claim them. */
export const PLACE_PAGE_PATH = /^\/[^/]+\/[^/]+\/?(?:\?|$)/

/** Colombia and Peru stay on the app shell. Every other single path is the landing page. */
export const COUNTRY_HUB_PATH = /^\/(?:colombia|peru)\/?(?:\?|$)/

/** The trip document. One segment, so it must be claimed before the landing catch-all. */
export const TRIP_PATH = /^\/trip\/?(?:\?|$)/

/** Files with an extension. The app shell must not claim them. */
export const STATIC_FILE_PATH = /\/[^/?]+\.[^/]+(?:\?|$)/
