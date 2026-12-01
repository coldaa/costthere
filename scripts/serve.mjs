// Serves dist/ the way `serve dist` did, with one addition: a request to the
// Railway host is sent to costthere.com, so the site has a single address.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import compression from 'compression'
import handler from 'serve-handler'

const DEFAULT_SITE_URL = 'https://costthere.com'

export function redirectTarget(host, url, siteUrl = DEFAULT_SITE_URL) {
  const name = (host ?? '').split(':')[0].toLowerCase()
  if (!name.endsWith('.up.railway.app')) return null
  return `${siteUrl.replace(/\/$/, '')}${url || '/'}`
}

// /colombia/bogota/ and /colombia/bogota served the same page. The address
// without the slash is the canonical one, so the slash form redirects to it.
export function trailingSlashTarget(url) {
  const [pathname, query] = splitQuery(url || '/')
  if (pathname === '/' || !pathname.endsWith('/')) return null
  // Leading slashes and backslashes collapse to one, or //evil.com/ would
  // redirect to //evil.com, which a browser reads as another site.
  const trimmed = pathname.replace(/\/+$/, '').replace(/^[/\\]+/, '/') || '/'
  return `${trimmed}${query}`
}

function splitQuery(url) {
  const index = url.indexOf('?')
  return index === -1 ? [url, ''] : [url.slice(0, index), url.slice(index)]
}

export function createServer({ publicDir, siteUrl = DEFAULT_SITE_URL }) {
  const config = JSON.parse(fs.readFileSync(path.join(publicDir, 'serve.json'), 'utf8'))
  const compress = promisify(compression())
  return http.createServer(async (request, response) => {
    const slashless = trailingSlashTarget(request.url)
    const target = redirectTarget(request.headers.host, slashless ?? request.url, siteUrl) ?? slashless
    if (target) {
      response.writeHead(301, { Location: target, 'Cache-Control': 'public, max-age=86400' })
      response.end()
      return
    }
    await compress(request, response)
    await handler(request, response, { ...config, public: publicDir })
  })
}

const entry = process.argv[1] ? path.resolve(process.argv[1]) : ''
if (entry === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const port = Number(process.env.PORT) || 3000
  createServer({ publicDir: path.join(root, 'dist'), siteUrl: process.env.SITE_URL || DEFAULT_SITE_URL }).listen(
    port,
    () => console.log(`Serving dist on http://localhost:${port}`),
  )
}
