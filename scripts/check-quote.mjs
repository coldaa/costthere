// Checks a quoted line exactly as the checker will, before a draft is run.
//
//   node scripts/check-quote.mjs <url> "<quoted line>"
//   node scripts/check-quote.mjs <url> --show "<search text>"   print matching lines of the fetched text
//
// The page is fetched the same way and into the same 30-day cache as a run,
// so a passing quote here passes there.
import { fetchSource, markdownFromScrape } from './place-run.mjs'

const [url, ...rest] = process.argv.slice(2)
if (!url || rest.length === 0) {
  console.error('Usage: node scripts/check-quote.mjs <url> "<quoted line>" | --show "<search text>"')
  process.exit(2)
}

const text = markdownFromScrape(await fetchSource(url))
if (rest[0] === '--show') {
  const needle = (rest[1] ?? '').toLowerCase()
  const lines = text.split('\n').filter((line) => line.toLowerCase().includes(needle))
  console.log(lines.slice(0, 40).join('\n') || '(no line contains that text)')
  process.exit(0)
}

const quote = rest.join(' ')
if (text.includes(quote)) {
  console.log('FOUND: the checker will accept this quoted line.')
} else {
  console.log('NOT FOUND: copy an exact span from the fetched text (use --show to see it).')
  process.exit(1)
}
