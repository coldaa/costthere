import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { HOME_CURRENCY_KEY } from '../src/features/converter/home-currency'
import { DAILY_SPEND_STORAGE_KEY } from '../src/features/place/daily-spend'
import { RATE_URL, STORAGE_KEY as RATES_STORAGE_KEY } from '../src/features/rates/rate-service'
import { TRIP_STORAGE_KEY } from '../src/features/trip/trip-storage'
import {
  KLOOK_PRIVACY_URL,
  loadCatalogue,
  PRIVACY_PATH,
  renderPrivacyPage,
  renderSitemap,
  repoRoot,
} from './render-guides.mjs'

const catalogue = loadCatalogue(repoRoot)
const html = renderPrivacyPage({ catalogue, stylesheetHref: '/assets/index.css', siteUrl: 'https://costthere.com' })
const page = new DOMParser().parseFromString(html, 'text/html')
const text = page.body.textContent ?? ''

function sourceFiles(dir: string): string[] {
  return fs
    .readdirSync(path.join(repoRoot, dir), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(ts|tsx|mjs)$/.test(file) && !/\.test\.tsx?$/.test(file))
    .map((file) => path.join(repoRoot, dir, file))
}

describe('privacy page', () => {
  it('is a static page with the site masthead and menu', () => {
    expect(page.documentElement.lang).toBe('en-GB')
    expect(page.title).toBe('Privacy and cookies | CostThere')
    expect(page.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://costthere.com/privacy')
    expect(page.querySelector('meta[name="robots"]')).toBeNull()
    expect(page.querySelector('meta[name="description"]')?.getAttribute('content')?.length).toBeLessThanOrEqual(160)
    expect(page.querySelector('h1')?.textContent).toBe('Privacy and cookies')
    expect(page.querySelector('.masthead .wordmark a')?.getAttribute('href')).toBe('/')
    const menu = page.getElementById('home-menu-panel')
    expect(menu?.querySelector('[href="/trip"]')?.textContent).toBe('My Trips')
    for (const country of catalogue.countries) {
      expect(menu?.querySelector(`[href="/${country.slug}"]`)).not.toBeNull()
    }
    expect(menu?.querySelector(`[href="${PRIVACY_PATH}"]`)?.textContent).toBe('Privacy and cookies')
  })

  it('names every key the site keeps in the browser, and where rates come from', () => {
    const keys = [...page.querySelectorAll('.privacy-list code')].map((node) => node.textContent)
    expect(keys.sort()).toEqual([HOME_CURRENCY_KEY, TRIP_STORAGE_KEY, DAILY_SPEND_STORAGE_KEY, RATES_STORAGE_KEY].sort())
    expect(text).toContain(new URL(RATE_URL).hostname)
    expect(text).toContain('service worker')
  })

  it('says the app sets no cookies and uses no session storage of its own', () => {
    for (const file of [...sourceFiles('src'), ...sourceFiles('scripts')]) {
      const source = fs.readFileSync(file, 'utf8')
      expect(source, file).not.toMatch(/document\.cookie|sessionStorage|set-cookie/i)
    }
    expect(text).toContain('CostThere sets no cookies of its own and has no accounts.')
  })

  it('lists the Klook cookies that load only after the tours ticket is tapped', () => {
    const klook = page.getElementById('klook')
    expect(klook?.textContent).toContain('Show activities and tours in')
    expect(klook?.textContent).toContain('Nothing from Klook or Travelpayouts loads until you tap it.')
    const cookies = [...(klook?.querySelectorAll('.privacy-cookies tbody th code') ?? [])].map((node) => node.textContent)
    expect(cookies).toEqual(['_ga', '_gid', '_gat_…', 'kepler_id', '__cf_bm', '_cfuvid'])
    expect(klook?.textContent).toContain('tpo.gg')
    expect(klook?.querySelector('a')?.getAttribute('href')).toBe(KLOOK_PRIVACY_URL)
  })

  it('explains the eSIM links, the visit counter and the missing banner', () => {
    expect(text).toContain('tpo.lv')
    expect(text).toContain('Cloudflare Web Analytics, which counts visits without cookies')
    expect(page.querySelector('#privacy-banner')?.textContent).toBe('Why there is no cookie banner')
  })

  it('loads only its own menu script, and writes no em dash', () => {
    const scripts = [...page.querySelectorAll('script')].map((node) => node.getAttribute('src'))
    expect(scripts).toEqual(['/src/site-menu.ts'])
    expect(html).not.toContain('—')
  })

  it('is in the sitemap', () => {
    const xml = renderSitemap(catalogue, 'https://costthere.com')
    expect(xml).toContain('<loc>https://costthere.com/privacy</loc>')
  })
})
