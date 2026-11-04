---
name: research-city
description: >-
  Research places into the catalogue with the city pipeline. Use when the
  user asks to research a city, run the price pipeline, draft a city guide,
  check a place, publish a checked place, or add a country's city guides.
---

# Research a city

The checker is `scripts/place-run.mjs`. It re-fetches each quoted line and checks search prices with `research/checker-prompt.md`. One country is one branch and one pull request. Run the checker once per place on that branch.

Work in the checkout that is open. A sibling worktree is outside this workspace.

## 1. Country sources

Before drafting a country's places, gather its sources once:

```bash
node scripts/country-sources.mjs <countrySlug>
```

The command searches once, fetches each result, and writes:

- `research/sources/<countrySlug>.json` — titles and URLs, committed with the places
- `.cache/research/sources/<countrySlug>.json` — the same pages, including markdown. Gitignored. Kept for 30 days.

A fresh cache does not search again. Pass `--refresh` to force it.

Draft quoted lines from those pages. A page that prices several cities is quoted by each city it prices. Fetch a further URL only when those pages do not support the item.

## 2. Draft

Read `research/city-question.md` and `research/checker-prompt.md`. Write one JSON draft per place:

```json
{
  "countrySlug": "colombia",
  "place": { "slug": "medellin", "name": "Medellín", "kind": "city", "reviewDate": "2026-10", "items": [], "sources": [] },
  "quotes": [{ "itemId": "coffee", "sourceTitle": "", "sourceUrl": "https://example.com/source", "quotedLine": "" }],
  "brief": [{ "text": "", "quotedLine": "" }]
}
```

Draft the ranges, source URLs, and quoted lines in parallel, one place per subagent, on a faster model. Review the answer, the brief, and each band's buys line in this session before the checker runs. The checker refuses a number that is not in the re-fetched quoted line, so a draft cannot publish a wrong amount. That copy is the part to read here.

The place page ranks on unique copy: the answer, the brief, and each band's buys line. Band coffee, lunch, beer, water, and dinner when a source supports mid-range plus budget or luxury. Posted taxi and transit fares stay one range. A shop-versus-bar or menú-versus-sit-down split belongs on bands, not buried in a context line.

Every city-basket item has a source URL and a quoted line. The quoted line contains that item's low and high, including each band. A range with no URL is not checked.

Done when every item in the draft has a `sourceUrl` and a `quotedLine` that contains its amounts, and every food-and-drink split the sources support is a band with its own buys line.

## 3. Run

`firecrawl` is the binary on PATH. The script does not install it. `SERPAPI_API_KEY` is read from `.env` and is not printed, committed, or written into the catalogue.

```bash
node scripts/place-run.mjs <draft.json> --closes <issue numbers>
```

Run it once per place on the same branch. A cached scrape or search younger than 30 days is reused, so a failed check can be fixed and re-run without fetching again. A page is fetched directly first. Firecrawl scrapes it only when that response is not usable text. Pass `--refresh` when a cached page is wrong.

The command writes `data/catalogue/places/<country>/<slug>.json` and appends `research/run-log.md`. It exits non-zero, and writes nothing, when a source URL is missing or a written amount is absent from that item's quoted line.

Done when every command exits 0. On a non-zero exit, fix that draft and run it again. Leave its catalogue file unchanged until then.

Do not add `src/data/price-guides/render-<slug>.test.ts`. `src/data/price-guides/render-places.test.ts` renders every catalogue place.

## 4. Prove

Once for the branch:

```bash
npm test
npm run test:e2e
```

Done when both commands exit 0.

## 5. Publish

One pull request for the country. Join each run's stdout, in the order the places were checked, into the pull request body. Each stdout already ends with `Closes #<n>` for the numbers passed to `--closes`.

Pass every issue this run finishes. When every sub-issue of the parent is in that list, pass the parent too. GitHub closes an issue whose `Closes #<n>` line is in the merged pull request.

A single place is still one pull request. Done when the pull request URL is returned, and the body closes each issue whose work is in the branch.
