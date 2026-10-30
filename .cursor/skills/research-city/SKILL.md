---
name: research-city
description: >-
  Research one place into the catalogue with the city pipeline. Use when the
  user asks to research a city, run the price pipeline, draft a city guide,
  check a place, or publish a checked place.
---

# Research a city

One place per run. The script is `scripts/place-run.mjs`. It asks `research/city-question.md` with the place name swapped in, re-fetches each quoted line, and checks search prices with `research/checker-prompt.md`.

Work on a branch in the checkout that is open. A sibling worktree is outside this workspace.

## 1. Draft

Read `research/city-question.md` and `research/checker-prompt.md`. Write a JSON draft:

```json
{
  "countrySlug": "colombia",
  "place": { "slug": "medellin", "name": "Medellín", "kind": "city", "reviewDate": "2026-10", "items": [], "sources": [] },
  "quotes": [{ "itemId": "coffee", "sourceTitle": "", "sourceUrl": "https://example.com/source", "quotedLine": "" }],
  "brief": [{ "text": "", "quotedLine": "" }]
}
```

The place page ranks on unique copy: the answer, the brief, and each band's buys line. Band coffee, lunch, beer, water, and dinner when a source supports mid-range plus budget or luxury. Posted taxi and transit fares stay one range. A shop-versus-bar or menú-versus-sit-down split belongs on bands, not buried in a context line.

Every city-basket item has a source URL and a quoted line. The quoted line contains that item's low and high, including each band. A range with no URL is not checked.

Done when every item in the draft has a `sourceUrl` and a `quotedLine` that contains its amounts, and every food-and-drink split the sources support is a band with its own buys line.

## 2. Run

`firecrawl` is the binary on PATH. The script does not install it. `SERPAPI_API_KEY` is read from `.env` and is not printed, committed, or written into the catalogue.

```bash
node scripts/place-run.mjs <draft.json> --closes <issue numbers>
```

The command scrapes each source URL once, then checks the draft. It writes `data/catalogue/places/<country>/<slug>.json` and appends `research/run-log.md`. It exits non-zero, and writes nothing, when a source URL is missing or a written amount is absent from that item's quoted line.

Done when the command exits 0. On a non-zero exit, fix the draft and run it again. Leave the catalogue file unchanged until then.

Add the place's render assertions to `src/data/price-guides/render-<slug>.test.ts`.

## 3. Prove

In this same checkout:

```bash
npm test
npm run test:e2e
```

Done when both commands exit 0.

## 4. Publish

Open the pull request with the script's stdout as the body. That stdout already ends with `Closes #<n>` for each number passed to `--closes`.

Pass every issue this run finishes. When every sub-issue of the parent is in that list, pass the parent too. GitHub closes an issue whose `Closes #<n>` line is in the merged pull request.

Done when the pull request URL is returned, and the body closes each issue whose work is in the branch.
