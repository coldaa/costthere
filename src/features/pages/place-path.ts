/** Two-segment place pages, including an optional query string. The app shell must not claim them. */
export const PLACE_PAGE_PATH = /^\/[^/]+\/[^/]+\/?(?:\?|$)/

/** Files with an extension. The app shell must not claim them. */
export const STATIC_FILE_PATH = /\/[^/?]+\.[^/]+(?:\?|$)/
