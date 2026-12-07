// Venue input: the restaurants and cafés of one catalogue place, with the
// links a menu price can be quoted from, via the Apify actor
// compass/crawler-google-places.
//
//   node scripts/venue-input.mjs japan/hakuba --venue Calico [--venue ...] [--max-usd 2]
//   node scripts/venue-input.mjs japan/hakuba --venue Calico --print-input
//   node scripts/venue-input.mjs japan/hakuba --dataset <raw.json>
//
// One search each for restaurants and cafés in the place, and one per named
// venue. No reviews are asked for: we want place-level data. Before a run the
// actor's default build is fetched and the input is refused if it names a
// field that build's input schema does not.
//
// The raw dataset is kept in .cache/research/venues/ (gitignored). The
// committed summary research/venues/<date>-<slug>.json has, per venue, the
// name, Maps URL, price label, rating count, website, menu URL and menu
// photos. It never holds review text or reviewer names.
//
// Each venue also carries a rating screen, never the score itself (Google's
// terms keep its ratings off our pages). A venue rated under 4.0 is not cited;
// one with fewer than 50 ratings is cited only when an independent guide
// figure agrees with its price. The screen chooses which venue to quote; it
// is not a source.
//
// --print-input prints the actor input and exits, so a run made another way
// (the Apify connector in a Claude session) uses the same input. --dataset
// summarises a raw dataset saved from such a run, without calling Apify.
//
// At $0.004 a place, 20 places a search costs about $0.08 a search. --images N
// adds the detail page ($0.002 a place) and $0.0005 an image, but the images
// carry no category, so they are never marked as menu photos (Hakuba, 2026-12-04).
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadEnvFile } from './place-run.mjs'
import { loadCatalogue, repoRoot } from './render-guides.mjs'

export const ACTOR = 'compass~crawler-google-places'
export const SEARCHES = ['restaurant', 'cafe']

export function readArgs(argv) {
  const args = { place: null, venues: [], maxUsd: 2, perSearch: 20, images: 0, dataset: null, printInput: false }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--venue') args.venues.push(argv[++index])
    else if (arg === '--max-usd') args.maxUsd = Number(argv[++index])
    else if (arg === '--per-search') args.perSearch = Number(argv[++index])
    else if (arg === '--images') args.images = Number(argv[++index])
    else if (arg === '--dataset') args.dataset = argv[++index]
    else if (arg === '--print-input') args.printInput = true
    else if (!arg.startsWith('--')) args.place = arg
  }
  if (!/^[a-z-]+\/[a-z0-9-]+$/.test(args.place ?? '')) throw new Error('Name a place as <country>/<slug>, e.g. japan/hakuba')
  if (!(args.maxUsd > 0)) throw new Error('--max-usd must be a positive number of dollars')
  return args
}

export function findPlace(catalogue, placeArg) {
  const [countrySlug, slug] = placeArg.split('/')
  const place = catalogue.places.find((entry) => entry.countrySlug === countrySlug && entry.slug === slug)
  const country = catalogue.countries.find((entry) => entry.slug === countrySlug)
  if (!place || !country) throw new Error(`${placeArg} is not a published place`)
  return { place, country }
}

export function actorInput({ place, country }, { venues = [], perSearch = 20, images = 0 } = {}) {
  return {
    searchStringsArray: [...SEARCHES, ...venues],
    locationQuery: `${place.name}, ${country.name}`,
    maxCrawledPlacesPerSearch: perSearch,
    language: 'en',
    maxReviews: 0,
    scrapeReviewsPersonalData: false,
    maxImages: images,
    scrapeImageAuthors: false,
  }
}

// Field names the input uses that the build's input schema does not name.
export function unknownInputFields(input, schema) {
  const known = new Set(Object.keys(schema?.properties ?? {}))
  return Object.keys(input).filter((field) => !known.has(field))
}

function textOf(value) {
  if (Array.isArray(value)) return value.map(textOf).join(' ')
  return typeof value === 'string' ? value : ''
}

// The data marks an image as a menu photo through its category. The actor's
// imageUrls are plain strings with no category, so they are never menu photos;
// imageCategories only says the place has a Menu tab on Google Maps.
export function isMenuImage(image) {
  const label = [image?.category, image?.categories, image?.imageCategory, image?.label].map(textOf).join(' ')
  return /\bmenu\b/i.test(label)
}

function imageUrl(image) {
  return typeof image === 'string' ? image : (image?.imageUrl ?? image?.url ?? null)
}

// Drops tracking parameters so a committed URL names only the page.
export function cleanUrl(value) {
  if (typeof value !== 'string' || !value) return null
  try {
    const url = new URL(value)
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|igsh|fbclid|gclid|s$|t$)/i.test(key)) url.searchParams.delete(key)
    }
    return url.toString()
  } catch {
    return null
  }
}

export const SCREEN_MIN_SCORE = 4.0
export const SCREEN_MIN_RATINGS = 50

export function ratingScreen(item) {
  if (typeof item.totalScore !== 'number') return 'unrated'
  if (item.totalScore < SCREEN_MIN_SCORE) return 'failed'
  if ((item.reviewsCount ?? 0) < SCREEN_MIN_RATINGS) return 'corroborate'
  return 'passed'
}

export function venueRows(items) {
  const seen = new Set()
  const rows = []
  for (const item of items) {
    const key = item.placeId ?? item.url ?? item.title
    if (!item.title || seen.has(key)) continue
    seen.add(key)
    const menuPhotos = (item.images ?? [])
      .filter(isMenuImage)
      .map((image) => ({ url: imageUrl(image), uploadedAt: image?.uploadedAt ?? null }))
      .filter((photo) => photo.url)
    rows.push({
      name: item.title,
      category: item.categoryName ?? null,
      placeId: item.placeId ?? null,
      googleMapsUrl: item.url ?? null,
      price: item.price ?? null,
      ratingCount: item.reviewsCount ?? null,
      screen: ratingScreen(item),
      website: cleanUrl(item.website),
      menuUrl: cleanUrl(typeof item.menu === 'string' ? item.menu : item.menu?.url),
      menuPhotos,
      menuPhotoTab: (item.imageCategories ?? []).some((category) => /^menu$/i.test(String(category))),
      closed: item.permanentlyClosed ? 'permanently' : item.temporarilyClosed ? 'temporarily' : null,
      searchString: item.searchString ?? null,
    })
  }
  return rows.sort((a, b) => (b.ratingCount ?? 0) - (a.ratingCount ?? 0) || a.name.localeCompare(b.name))
}

async function apify(url, token, init = {}) {
  const response = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } })
  if (!response.ok) throw new Error(`Apify ${init.method ?? 'GET'} ${new URL(url).pathname} failed (${response.status})`)
  return response.json()
}

async function runActor(input, token, maxUsd) {
  const build = await apify(`https://api.apify.com/v2/acts/${ACTOR}/builds/default`, token)
  let schema = build.data?.inputSchema ?? build.data?.actorDefinition?.input
  if (typeof schema === 'string') schema = JSON.parse(schema)
  const unknown = unknownInputFields(input, schema)
  if (unknown.length) throw new Error(`The actor's default build does not name ${unknown.join(', ')}`)
  const url = new URL(`https://api.apify.com/v2/acts/${ACTOR}/run-sync-get-dataset-items`)
  url.searchParams.set('maxTotalChargeUsd', String(maxUsd))
  return apify(url, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

async function main() {
  const args = readArgs(process.argv.slice(2))
  const catalogue = loadCatalogue(repoRoot, { generatedLinks: false })
  const { place, country } = findPlace(catalogue, args.place)
  const input = actorInput({ place, country }, args)
  if (args.printInput) {
    console.log(JSON.stringify(input, null, 2))
    return
  }

  const date = new Date().toISOString().slice(0, 10)
  const rawFile = path.join(repoRoot, '.cache', 'research', 'venues', `${date}-${place.slug}.json`)
  let items
  if (args.dataset) {
    items = JSON.parse(fs.readFileSync(args.dataset, 'utf8'))
  } else {
    loadEnvFile(path.join(repoRoot, '.env'))
    const token = process.env.APIFY_TOKEN?.trim()
    if (!token) {
      console.error('APIFY_TOKEN is unset. Add it to .env; it is never printed or committed.')
      process.exit(1)
    }
    items = await runActor(input, token, args.maxUsd)
  }
  if (path.resolve(args.dataset ?? '') !== rawFile) {
    fs.mkdirSync(path.dirname(rawFile), { recursive: true })
    fs.writeFileSync(rawFile, `${JSON.stringify(items, null, 2)}\n`)
  }

  const venues = venueRows(items)
  const file = path.join(repoRoot, 'research', 'venues', `${date}-${place.slug}.json`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const summary = { date, place: args.place, actor: ACTOR.replace('~', '/'), input, venues }
  fs.writeFileSync(file, `${JSON.stringify(summary, null, 2)}\n`)
  const withLinks = venues.filter((venue) => venue.website || venue.menuUrl).length
  console.log(`${venues.length} venues (${withLinks} with a website or menu link) written to ${path.relative(repoRoot, file)}`)
}

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : ''
if (entry === import.meta.url) {
  main().catch((error) => {
    const token = process.env.APIFY_TOKEN
    const message = error instanceof Error ? error.message : 'Venue input failed'
    console.error(token ? message.replaceAll(token, '[redacted]') : message)
    process.exit(1)
  })
}
