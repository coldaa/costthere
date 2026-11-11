# Deepening a place from demand

A deepening run answers specific money questions travellers search for, listed in `research/demand/`. It adds prices and sourced facts to a place that is already published. The run merges the draft into the current place and keeps everything else. For ski resorts, `research/ski-resort-question.md` has the resort-specific items; this brief covers everything else.

## What to add

Each gap in the demand file names the question and the kind of answer. Draft only what a source supports; leave the rest out. Never guess.

Prices are items. Name a new item's id by kind:

| Kind | id pattern | Label example |
|---|---|---|
| Entry ticket | `entrance-<thing>` | Tokyo Skytree adult ticket |
| Getting somewhere | `transfer-<from>-<to>` | Shinkansen, Tokyo to Kyoto |
| Tour or activity | `tour-<thing>` | Dune buggy and sandboarding tour |
| Lift, ropeway or gondola ride | `ride-<thing>` | Furano Ropeway, one ride |
| A named restaurant | `restaurant-<name>` | Central tasting menu |
| Taxi starting fare | `taxi` | Taxi starting fare |

Every item needs `low`, `high`, a `context` of more than 12 characters (adult or child, season, one-way or return, reserved or not, exactly as the source says), and one quote with `sourceTitle`, `sourceUrl` and a `quotedLine` that contains every stored amount.

Answers that are not a price are facts:

```json
{ "topic": "fees", "text": "", "sourceTitle": "", "sourceUrl": "https://", "quotedLine": "" }
```

Topics: `fees` (what a ticket covers, free entry, where to buy), `transfer` (how to book, how often it runs, journey time), `cash` (ATMs, cards). A number in the sentence must also appear in the quoted line.

## Sources

Use the operator's own page first: the attraction, the railway (JR Central for the Tokaido Shinkansen, JR East for the Hokuriku Shinkansen, JR West for Kansai), the bus company, the restaurant, the park authority, the tourism ticket office (COSITUC for Cusco's boleto turístico). Use a blog or aggregator only when the operator publishes no price, and name it plainly in the source title. The page must name the place with the price. Prefer a page that states the year or season.

## Quoted lines

The checker accepts a quote only when the fetched page text contains it exactly. Use `node scripts/check-quote.mjs <url> --show "<text>"` to read the text the checker sees and `node scripts/check-quote.mjs <url> "<quote>"` to confirm a quote (it must print FOUND). Where the price sits in a table, quote a span that includes the row or column label as well as the amount, so the quote shows what the number is. A bare amount such as `¥1,000` is not enough.

## Draft file

```json
{
  "countrySlug": "",
  "place": { "slug": "", "name": "", "kind": "city", "reviewDate": "2026-11", "items": [], "sources": [{ "title": "", "url": "" }] },
  "quotes": [{ "itemId": "", "sourceTitle": "", "sourceUrl": "", "quotedLine": "" }],
  "facts": []
}
```

`items` and `quotes` hold only the new items. `sources` lists every URL a new item uses. Copy `slug`, `name` and `kind` from `data/catalogue/places/<country>/<slug>.json`. Do not draft `answer`, `brief` or `groups` unless that place already has groups; if it does, `groups` must list every current id plus the new ones.
