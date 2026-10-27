/// <reference lib="webworker" />

import { clientsClaim } from 'workbox-core'
import { ExpirationPlugin } from 'workbox-expiration'
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { NetworkFirst } from 'workbox-strategies'
import { COUNTRY_HUB_PATH, PLACE_PAGE_PATH, STATIC_FILE_PATH, TRIP_PATH } from './features/pages/place-path'

declare let self: ServiceWorkerGlobalScope

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)
// /index.html redirects to / with clean URLs, so that precache entry is the landing page.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/app-shell.html'), {
    allowlist: [COUNTRY_HUB_PATH, TRIP_PATH],
  }),
)
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/home.html'), {
    denylist: [PLACE_PAGE_PATH, STATIC_FILE_PATH, COUNTRY_HUB_PATH, TRIP_PATH],
  }),
)

registerRoute(
  ({ url }) => url.hostname === 'api.frankfurter.dev',
  new NetworkFirst({
    cacheName: 'exchange-rates',
    networkTimeoutSeconds: 4,
    plugins: [
      new ExpirationPlugin({
        maxEntries: 8,
        maxAgeSeconds: 60 * 60 * 24 * 14,
      }),
    ],
  }),
)
