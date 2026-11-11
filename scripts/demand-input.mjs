// Demand input: the money questions travellers type about each catalogue place,
// from Google autocomplete via the Apify actor aitorsm/keyword-fanout.
//
//   APIFY_TOKEN=... node scripts/demand-input.mjs [--country gb] [--per-seed 45] [--max-usd 5]
//
// Writes research/demand/<date>-<country>.json: one row per question, with the
// place it came from. Search volume is off on purpose: below head terms every
// tool reports 0 or 10, so Search Console impressions stand in for volume.
// At $0.005 per question, 22 places at 45 questions each costs about $5.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadEnvFile } from './place-run.mjs'
import { loadCatalogue, repoRoot } from './render-guides.mjs'

const ACTOR = 'aitorsm~keyword-fanout'

// Words that pull in questions that are not a traveller's money question.
export const NOISE = [
  'costco',
  'costa',
  'costume',
  'costumbre',
  'cost of living',
  'costo de vida',
  'veneers',
  'botox',
  'dental',
  'nisekoi',
  'one piece',
  'conan',
  'ohio',
]

export function seedsFor(place) {
  const name = place.name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  return [`${name} price`, `how much ${name}`]
}

export function isNoise(keyword) {
  const text = keyword.toLowerCase()
  return NOISE.some((word) => text.includes(word))
}

export function demandRows(items, seedToPlace) {
  const seen = new Set()
  const rows = []
  for (const item of items) {
    const keyword = String(item.keyword ?? '').trim()
    if (!keyword || isNoise(keyword) || seen.has(keyword)) continue
    seen.add(keyword)
    const place = seedToPlace.get(item.seed)
    rows.push({
      place: place ? `${place.countrySlug}/${place.slug}` : null,
      keyword,
      rank: item.best_rank ?? null,
      representative: item.is_cluster_representative ?? true,
    })
  }
  return rows.sort((a, b) => String(a.place).localeCompare(String(b.place)) || (a.rank ?? 99) - (b.rank ?? 99))
}

function readArgs(argv) {
  const args = { country: 'gb', perSeed: 45, maxUsd: 5 }
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--country') args.country = argv[++index]
    if (argv[index] === '--per-seed') args.perSeed = Number(argv[++index])
    if (argv[index] === '--max-usd') args.maxUsd = Number(argv[++index])
  }
  return args
}

async function main() {
  loadEnvFile(path.join(repoRoot, '.env'))
  const token = process.env.APIFY_TOKEN?.trim()
  if (!token) {
    console.error('APIFY_TOKEN is unset. Add it to .env; it is never printed or committed.')
    process.exit(1)
  }
  const { country, perSeed, maxUsd } = readArgs(process.argv.slice(2))
  const catalogue = loadCatalogue(repoRoot, { generatedLinks: false })
  const seedToPlace = new Map()
  for (const place of catalogue.places) for (const seed of seedsFor(place)) seedToPlace.set(seed, place)

  const url = new URL(`https://api.apify.com/v2/acts/${ACTOR}/run-sync-get-dataset-items`)
  url.searchParams.set('maxTotalChargeUsd', String(maxUsd))
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      seeds: [...seedToPlace.keys()],
      sources: ['google'],
      countries: [country],
      coverage: 'quick',
      maxKeywordsPerSeed: Math.max(1, Math.floor(perSeed / 2)),
      cluster: true,
      generateArtifact: false,
      serpEnrich: false,
      enrichVolume: false,
    }),
  })
  if (!response.ok) throw new Error(`Apify run failed (${response.status})`)
  const rows = demandRows(await response.json(), seedToPlace)
  const date = new Date().toISOString().slice(0, 10)
  const file = path.join(repoRoot, 'research', 'demand', `${date}-${country}.json`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify({ date, country, actor: ACTOR, rows }, null, 2)}\n`)
  console.log(`${rows.length} questions written to ${path.relative(repoRoot, file)}`)
}

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : ''
if (entry === import.meta.url) {
  main().catch((error) => {
    const token = process.env.APIFY_TOKEN
    const message = error instanceof Error ? error.message : 'Demand input failed'
    console.error(token ? message.replaceAll(token, '[redacted]') : message)
    process.exit(1)
  })
}
