import { pathToFileURL } from 'node:url'
import {
  countryBundlePath,
  countrySourceQuery,
  fetchSource,
  firecrawlSearch,
  markdownFromScrape,
  readCountryBundle,
  searchResultPages,
  writeCountrySources,
} from './place-run.mjs'
import { loadCatalogue, repoRoot } from './render-guides.mjs'

export function readCountryArgs(argv) {
  return {
    refresh: argv.includes('--refresh'),
    countrySlug: argv.find((arg) => !arg.startsWith('--')),
  }
}

export async function gatherCountrySources({ root, country, refresh = false, now = Date.now(), search, fetchPage }) {
  if (!refresh) {
    const bundle = readCountryBundle(root, country.slug, now)
    if (bundle) return { cached: true, bundle }
  }
  const query = countrySourceQuery(country.name, country.currency)
  const found = searchResultPages(await search(query, country.iso))
  if (found.length === 0) throw new Error(`No sources found for ${country.name}`)
  const pages = []
  for (const page of found) {
    try {
      const scrape = await fetchPage(page.url)
      pages.push({
        url: page.url,
        title: page.title || scrape?.metadata?.title || page.url,
        description: page.description,
        markdown: markdownFromScrape(scrape),
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'fetch failed'
      console.error(`Skipped ${page.url}: ${message}`)
    }
  }
  if (pages.length === 0) throw new Error(`No sources could be fetched for ${country.name}`)
  const written = writeCountrySources({ root, countrySlug: country.slug, query, pages, now })
  return { cached: false, bundle: written.bundle }
}

async function main() {
  const { countrySlug, refresh } = readCountryArgs(process.argv.slice(2))
  if (!countrySlug) {
    console.error('Pass a country slug. Example: node scripts/country-sources.mjs peru')
    process.exit(1)
  }
  const catalogue = loadCatalogue(repoRoot)
  const country = catalogue.countries.find((entry) => entry.slug === countrySlug)
  if (!country) {
    console.error(`No country ${countrySlug}`)
    process.exit(1)
  }
  const result = await gatherCountrySources({
    root: repoRoot,
    country,
    refresh,
    search: (query, iso) => firecrawlSearch(query, iso),
    fetchPage: (url) => fetchSource(url, { root: repoRoot, refresh }),
  })
  const where = countryBundlePath(repoRoot, country.slug)
  const until = new Date(result.bundle.expiresAt).toISOString().slice(0, 10)
  const verb = result.cached ? 'Cached sources' : 'Wrote sources'
  console.log(`${verb} for ${country.name} until ${until}: ${where}`)
  for (const page of result.bundle.pages) console.log(page.url)
}

function invokedDirectly() {
  const entry = process.argv[1]
  if (!entry) return false
  return import.meta.url === pathToFileURL(entry).href
}

if (invokedDirectly()) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : 'Country source run failed')
    process.exit(1)
  })
}
