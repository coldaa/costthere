// Gives every catalogue price its own source, check date and check status,
// read from research/run-log.md. The log is the record of what the checker
// did, so this only copies facts out of it; it never fetches anything.
//
//   node scripts/item-provenance.mjs          write the catalogue files
//   node scripts/item-provenance.mjs --dry    print what would change
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { loadCatalogue, repoRoot } from './render-guides.mjs'

const SKIPPED = 'Search check skipped. SerpAPI was not called.'

// One record per checked item, in log order. Each run starts with
// "Accepted N of M." and its items are blank-line separated blocks.
export function parseRunLog(text, lineDates = []) {
  const lines = text.split('\n')
  const runs = []
  let run = null
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (/^Accepted \d+ of \d+\.$/.test(line)) {
      run = { records: [], searchChecked: true }
      runs.push(run)
      continue
    }
    if (!run) continue
    if (line.trim() === SKIPPED) run.searchChecked = false
    const range = /^Range: ([\d.]+) to ([\d.]+)$/.exec(lines[index + 1] ?? '')
    const source = /^Source: (.+)$/.exec(lines[index + 2] ?? '')
    const url = /^(https:\/\/\S+)$/.exec(lines[index + 3] ?? '')
    if (!range || !source || !url || !line.trim()) continue
    const record = {
      label: line.trim(),
      low: Number(range[1]),
      high: Number(range[2]),
      title: source[1].trim(),
      url: url[1],
      flagged: false,
      date: lineDates[index] ?? null,
      run,
    }
    for (let next = index + 4; next < lines.length && lines[next].trim() !== ''; next += 1) {
      if (/^Flagged price/.test(lines[next])) record.flagged = true
    }
    run.records.push(record)
    index += 3
  }
  return runs.flatMap((entry) => entry.records)
}

function itemSpan(item) {
  if (!item.bands) return { low: item.low, high: item.high }
  return {
    low: Math.min(...item.bands.map((band) => band.low)),
    high: Math.max(...item.bands.map((band) => band.high)),
  }
}

// The newest log record for this item: same range, and a URL the place cites.
export function matchRecord(item, place, records) {
  const span = itemSpan(item)
  const urls = new Set((place.sources ?? []).map((source) => source.url))
  const candidates = records.filter(
    (record) => record.low === span.low && record.high === span.high && urls.has(record.url),
  )
  const labelled = candidates.filter((record) => record.label === item.label)
  return (labelled.length > 0 ? labelled : candidates).at(-1) ?? null
}

export function provenance(record) {
  return {
    source: { title: record.title, url: record.url },
    checked: record.date,
    check: record.flagged ? 'hand-checked' : 'verified',
    searchChecked: record.run.searchChecked,
  }
}

// The commit date that added each line of the log.
function blameDates(file) {
  const out = execFileSync('git', ['blame', '--line-porcelain', file], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const dates = []
  let time = null
  for (const line of out.split('\n')) {
    if (line.startsWith('committer-time ')) time = Number(line.slice('committer-time '.length))
    if (line.startsWith('\t')) dates.push(new Date(time * 1000).toISOString().slice(0, 10))
  }
  return dates
}

function main() {
  const dry = process.argv.includes('--dry')
  const logPath = path.join(repoRoot, 'research', 'run-log.md')
  const records = parseRunLog(fs.readFileSync(logPath, 'utf8'), blameDates('research/run-log.md'))
  const catalogue = loadCatalogue(repoRoot, { generatedLinks: false })
  const missing = []
  for (const place of catalogue.places) {
    const file = path.join(repoRoot, 'data/catalogue/places', place.countrySlug, `${place.slug}.json`)
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
    let changed = false
    for (const item of raw.items) {
      if (item.source && item.checked) continue
      if (item.bands?.length && item.bands.every((band) => band.source && band.checked)) continue
      const record = matchRecord(item, raw, records)
      if (!record) {
        missing.push(`${place.countrySlug}/${place.slug} ${item.id}`)
        continue
      }
      Object.assign(item, provenance(record))
      changed = true
    }
    if (changed && !dry) fs.writeFileSync(file, `${JSON.stringify(raw, null, 2)}\n`)
    if (changed) console.log(`${dry ? 'would update' : 'updated'} ${place.countrySlug}/${place.slug}`)
  }
  if (missing.length > 0) console.log(`No log record for:\n  ${missing.join('\n  ')}`)
}

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : ''
if (entry === import.meta.url) main()
