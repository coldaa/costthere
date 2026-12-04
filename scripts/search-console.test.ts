import { generateKeyPairSync, verify } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  dateWindows,
  digest,
  flattenRow,
  pullSnapshot,
  serviceAccountAssertion,
  siteOrigin,
  sitemapUrls,
} from './search-console.mjs'

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const account = {
  client_email: 'reader@costthere.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
}

describe('Search Console snapshot', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ends the window yesterday and compares it with the 28 days before', () => {
    expect(dateWindows(new Date('2026-12-04T19:00:00Z'))).toEqual({
      current: { start: '2026-11-06', end: '2026-12-03' },
      previous: { start: '2026-10-09', end: '2026-11-05' },
      trend: { start: '2026-09-05', end: '2026-12-03' },
    })
  })

  it('signs a read-only token request with the service account key', () => {
    const jwt = serviceAccountAssertion(account, 1_800_000_000)
    const [header, claims, signature] = jwt.split('.')
    expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toEqual({
      iss: account.client_email,
      scope: 'https://www.googleapis.com/auth/webmasters.readonly',
      aud: 'https://oauth2.googleapis.com/token',
      iat: 1_800_000_000,
      exp: 1_800_003_600,
    })
    expect(verify('sha256', Buffer.from(`${header}.${claims}`), publicKey, Buffer.from(signature, 'base64url'))).toBe(
      true,
    )
  })

  it('finds the origin of a domain or URL-prefix property', () => {
    expect(siteOrigin('sc-domain:costthere.com')).toBe('https://costthere.com')
    expect(siteOrigin('https://costthere.com/')).toBe('https://costthere.com')
  })

  it('reads the URLs out of a sitemap', () => {
    const xml = '<urlset><url><loc>https://costthere.com/</loc></url><url><loc> https://costthere.com/japan </loc></url></urlset>'
    expect(sitemapUrls(xml)).toEqual(['https://costthere.com/', 'https://costthere.com/japan'])
  })

  it('names each key of an API row after its dimension', () => {
    const row = { keys: ['calico hakuba', 'https://costthere.com/japan/hakuba'], clicks: 0, impressions: 20, ctr: 0, position: 31.456 }
    expect(flattenRow(row, ['query', 'page'])).toEqual({
      query: 'calico hakuba',
      page: 'https://costthere.com/japan/hakuba',
      clicks: 0,
      impressions: 20,
      ctr: 0,
      position: 31.5,
    })
  })

  it('pulls every report, pages through long results and keeps a failed inspection as a row', async () => {
    const queryBodies: Array<{ dimensions: string[]; startRow: number }> = []
    const fetchMock = vi.fn(async (url: string, init?: { body?: string }) => {
      const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })
      if (url === 'https://oauth2.googleapis.com/token') return json({ access_token: 'token' })
      if (url.endsWith('/webmasters/v3/sites')) {
        return json({ siteEntry: [{ siteUrl: 'sc-domain:costthere.com', permissionLevel: 'siteRestrictedUser' }] })
      }
      if (url.endsWith('/sitemaps')) return json({ sitemap: [{ path: 'https://costthere.com/sitemap.xml', errors: '0' }] })
      if (url === 'https://costthere.com/sitemap.xml') {
        return new Response('<loc>https://costthere.com/japan</loc><loc>https://costthere.com/japan/hakuba</loc>')
      }
      if (url.endsWith('/urlInspection/index:inspect')) {
        const { inspectionUrl } = JSON.parse(init?.body ?? '{}')
        if (inspectionUrl.endsWith('/japan')) return new Response('forbidden', { status: 403 })
        return json({ inspectionResult: { indexStatusResult: { verdict: 'PASS', coverageState: 'Submitted and indexed' } } })
      }
      const body = JSON.parse(init?.body ?? '{}')
      queryBodies.push(body)
      if (body.dimensions.join() === 'query,page' && body.startRow === 0) {
        return json({ rows: Array.from({ length: 25000 }, (_, i) => ({ keys: [`q${i}`, 'p'], clicks: 0, impressions: 1, ctr: 0, position: 30 })) })
      }
      if (body.dimensions.join() === 'query,page') {
        return json({ rows: [{ keys: ['last', 'p'], clicks: 1, impressions: 1, ctr: 1, position: 2 }] })
      }
      if (body.dimensions.length === 0) return json({ rows: [{ clicks: 5, impressions: 693, ctr: 0.0072, position: 22.4 }] })
      return json({})
    })
    vi.stubGlobal('fetch', fetchMock)

    const snapshot = await pullSnapshot({
      env: { GSC_SERVICE_ACCOUNT: JSON.stringify(account) },
      today: new Date('2026-12-04T12:00:00Z'),
    })

    expect(snapshot.site).toBe('sc-domain:costthere.com')
    expect(snapshot.totals).toEqual({ clicks: 5, impressions: 693, ctr: 0.0072, position: 22.4 })
    expect(snapshot.queries).toHaveLength(25001)
    expect(queryBodies.filter((body) => body.dimensions.join() === 'query,page').map((body) => body.startRow)).toEqual([
      0, 25000,
    ])
    expect(snapshot.inspection[0]).toMatchObject({ url: 'https://costthere.com/japan', error: expect.stringContaining('403') })
    expect(snapshot.inspection[1]).toMatchObject({ verdict: 'PASS', coverageState: 'Submitted and indexed' })
  })

  it('writes a digest that leads with totals, indexing problems and the queries closest to a click', () => {
    const page = (path: string) => `https://costthere.com${path}`
    const text = digest({
      site: 'sc-domain:costthere.com',
      pulledAt: '2026-12-04T06:00:00Z',
      windows: dateWindows(new Date('2026-12-04T06:00:00Z')),
      totals: { clicks: 5, impressions: 693, ctr: 0.0072, position: 22.4 },
      previousTotals: { clicks: 0, impressions: 120, ctr: 0, position: 35 },
      daily: [],
      pages: [
        { page: page('/japan'), clicks: 0, impressions: 40, ctr: 0, position: 40 },
        { page: page('/japan/hakuba'), clicks: 3, impressions: 300, ctr: 0.01, position: 18 },
      ],
      previousPages: [{ page: page('/japan/hakuba'), clicks: 0, impressions: 50, ctr: 0, position: 30 }],
      queries: [
        { query: 'calico hakuba', page: page('/japan/hakuba'), clicks: 0, impressions: 20, ctr: 0, position: 31.5 },
        { query: 'hakuba lift pass | price', page: page('/japan/hakuba'), clicks: 1, impressions: 9, ctr: 0.11, position: 7.2 },
      ],
      countries: [{ country: 'gbr', clicks: 1, impressions: 200, ctr: 0, position: 20 }],
      devices: [{ device: 'MOBILE', clicks: 4, impressions: 500, ctr: 0, position: 20 }],
      sitemaps: [],
      inspection: [
        { url: page('/japan/hakuba'), verdict: 'PASS', coverageState: 'Submitted and indexed', lastCrawlTime: '2026-11-30T10:00:00Z' },
        { url: page('/peru/colca'), verdict: 'NEUTRAL', coverageState: 'Crawled - currently not indexed' },
      ],
    })

    expect(text).toContain('# Search Console, 2026-11-06 to 2026-12-03')
    expect(text).toContain('| Impressions | 693 | 120 |')
    expect(text).toContain('1 of 2 sitemap URLs are on Google.')
    expect(text.indexOf('/peru/colca')).toBeLessThan(text.indexOf('| /japan/hakuba | PASS'))
    expect(text).toContain('| /japan/hakuba | 3 | 300 | 50 | 18 | 2 |')
    expect(text).toContain('| hakuba lift pass \\| price | /japan/hakuba | 9 | 1 | 7.2 |')
    const further = text.slice(text.indexOf('## Queries further back'))
    expect(further).toContain('| calico hakuba | /japan/hakuba | 20 | 0 | 31.5 |')
    expect(text).toContain('Impressions by country: gbr 200.')
  })
})
