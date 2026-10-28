/** Hub when the single path segment is a published country slug. */
export function countryHubPattern(slugs) {
  const body = slugs.map((slug) => slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  return new RegExp(`^/(?:${body})/?(?:\\?|$)`)
}

/** The landing page is only `/`. An unknown path is not the landing page. */
export function isLandingPath(pathname) {
  const path = pathname.split('?')[0]
  return path === '/' || path === ''
}

/** Country hubs and the trip document are the app shell. */
export function isAppShellPath(pathname, slugs) {
  const path = pathname.split('?')[0].replace(/\/$/, '') || '/'
  if (path === '/trip') return true
  const match = path.match(/^\/([a-z]+)$/)
  return Boolean(match && slugs.includes(match[1]))
}

/** Vite internals and files with an extension must reach the dev server. */
export function isViteAssetPath(pathname) {
  const path = pathname.split('?')[0]
  if (path.startsWith('/@') || path.startsWith('/src/') || path.startsWith('/node_modules/')) return true
  return /\/[^/]+\.[^/]+$/.test(path)
}
