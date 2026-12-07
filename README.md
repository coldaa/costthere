# CostThere

What things cost where you're going, in the local currency, with every price checked against a source.

**Live at [costthere.com](https://costthere.com)** · 24 price guides across Colombia, Japan and Peru · 3,320 visitors in the 30 days to 7 December 2026

<p align="center">
  <img src="docs/screenshots/home.png" alt="Home page with floating local prices: a coffee in Bogotá, pho in Hanoi, a taxi in Cartagena" width="250" />
  <img src="docs/screenshots/cusco.png" alt="Cusco guide showing coffee at S/ 8.00 to 15.00, with the pound amount and the source it was checked against" width="250" />
  <img src="docs/screenshots/japan.png" alt="Japan page with a yen to pounds converter and a list of cities" width="250" />
</p>

## Why it exists

A currency converter tells you what S/40 is in pounds. It doesn't tell you whether S/40 is a fair price for a taxi in Cusco, which is usually what you want to know when someone quotes you a price.

CostThere shows typical local prices for coffee, lunch, beer, taxis and the rest, in the local currency first, with your home currency beside it. Coffee, lunch and dinner are split into budget, mid-range and luxury where the sources support it. If there is no source for a band, the guide leaves it empty and says so.

## How a price gets published

A price guide is only useful if you can trust where each number came from. Agents do the research, but every price has to pass a check made by plain code, not a model, before a person publishes it.

```mermaid
flowchart TD
    D["What travellers search for<br/>scripts/demand-input.mjs"] --> S["Sources for the country<br/>scripts/country-sources.mjs"]
    S --> A["An agent drafts each price,<br/>quoting the exact line it came from"]
    A --> R["Re-fetch every source page<br/>scripts/place-run.mjs"]
    R --> C{"Checker: plain code, no model<br/>src/features/research/outcome.ts"}
    G["Google featured snippet and AI overview,<br/>via SerpAPI"] --> C
    C -->|"quote found, search prices within 2x"| OK["Accepted"]
    C -->|"quote missing, or a search price over 2x out"| F["Flagged"]
    OK --> PR["Pull request listing every range,<br/>source and quoted line"]
    F --> PR
    PR --> H["I review and merge"]
    H --> B["Build renders static pages<br/>scripts/render-guides.mjs"]
```

The rules that make this trustworthy:

- **A model drafts, code accepts, a person publishes.** The agent can only propose. The decision is plain TypeScript, and nothing reaches the site without a merged pull request ([ADR 0006](docs/adr/0006-research-publishes-a-pull-request.md)).
- **The quote must match character for character.** A quoted line that was tidied, shortened or paraphrased is flagged, so an agent can't invent a source or smooth one over.
- **Google is a second opinion, not the source.** A price is flagged if the featured snippet or AI overview states one more than twice the drafted high or less than half the drafted low. That multiple is a single value in [`research/checker-prompt.md`](research/checker-prompt.md), so it can change without a code hunt.
- **Each price carries its own check.** A published price stores its source, the date it was checked and whether the checker or a person accepted it ([ADR 0007](docs/adr/0007-a-merged-price-is-verified.md), [ADR 0010](docs/adr/0010-each-price-carries-its-own-check.md)). The site says when a price was checked, never that it's live.
- **Fetches are cached for 30 days**, so a repeat run doesn't scrape the same page again ([ADR 0008](docs/adr/0008-research-fetches-are-cached.md)). [`scripts/check-quote.mjs`](scripts/check-quote.mjs) checks a single quote the same way a run will, before the run.

## Architecture

There is no database and no account system. The published prices are JSON files in git, and the site is built from them.

- **Catalogue.** One file per country and per place in [`data/catalogue`](data/catalogue). Tests fail if the catalogue breaks a rule, for example two places sharing a slug or a country with no fallback rate.
- **Static pages.** `npm run build` type-checks, builds the app with Vite, then [`scripts/render-guides.mjs`](scripts/render-guides.mjs) writes HTML for every place, country, the home page and the sitemap. Every page a search engine can index reads without JavaScript.
- **The app.** React and TypeScript on top of those pages: the converter, the trip planner and home currency. It installs on a phone and keeps converting offline with the last saved rate from [Frankfurter](https://frankfurter.dev).
- **Trips.** A trip is a list of stops and dates held in the URL, so you share it by sending the link. Nothing about a traveller is stored on a server.
- **Offers.** Two kinds of partner offer, both labelled as partner content:
  - **eSIM.** Each country can show one eSIM offer, a partner link with `rel="sponsored"`. The links are generated through the Travelpayouts API at build ([`scripts/fetch-offer-links.mjs`](scripts/fetch-offer-links.mjs)).
  - **Klook activities and tours.** Seven places (Cusco, Lima, Cartagena, Tokyo, Kyoto, Osaka and Hiroshima) show a "Things to do" card below the eSIM offer. The page ships no partner script: Klook's widget, and the cookies it sets, load only when the visitor taps for them, so there is no consent banner ([ADR 0012](docs/adr/0012-partner-listings-load-on-tap.md)). An end-to-end test checks nothing is requested from Travelpayouts or Klook before the tap. Prices in the widget follow the visitor's saved home currency.
- **Country hubs.** Each country page answers "how much is food in {country}" with local prices and a US dollar figure beside them at that day's rate, dated, because the searches that reach the hubs ask in dollars ([ADR 0011](docs/adr/0011-the-country-hub-prints-dated-dollars.md)).
- **Privacy.** A [privacy and cookies page](https://costthere.com/privacy) says what the site and its partners store.
- **Server.** [`scripts/serve.mjs`](scripts/serve.mjs) serves the build on Railway, with compression and canonical redirects.

### Where to look

| Path | What's there |
|---|---|
| [`src/features/research`](src/features/research) | The checker: re-fetched quotes, search-price parsing, accept or flag |
| [`src/features/converter`](src/features/converter), [`src/features/rates`](src/features/rates) | Conversion, home currency, rate fetching, freshness and the offline fallback |
| [`src/features/trip`](src/features/trip) | Trips across countries, the trip total and storage |
| [`src/routes`](src/routes), [`src/components`](src/components) | App pages and UI |
| [`src/data`](src/data) | Catalogue loading, types and the rules it must follow |
| [`scripts`](scripts) | Research runs, static page rendering, partner links, the tours card and the production server |
| [`research`](research) | The researcher and checker prompts, the run log, country sources and search demand |
| [`docs/adr`](docs/adr) | Decisions, with the options that were rejected |
| [`e2e`](e2e) | Playwright tests against the built site |

## Decisions and language

Every decision that would be hard to reverse, or surprising without context, is an ADR with the options that were turned down:

1. [Priced copy lives on the place page](docs/adr/0001-priced-copy-lives-on-the-place-page.md)
2. [The allowance lives in the browser](docs/adr/0002-allowance-lives-in-the-browser.md)
3. [A banded item has no single range](docs/adr/0003-a-banded-item-has-no-single-range.md)
4. [The price guide is shown as cards](docs/adr/0004-the-price-guide-is-shown-as-cards.md)
5. [A band is identified by its colour](docs/adr/0005-a-band-is-identified-by-its-colour.md)
6. [The research pipeline publishes a pull request](docs/adr/0006-research-publishes-a-pull-request.md)
7. [A merged price is verified](docs/adr/0007-a-merged-price-is-verified.md)
8. [Research fetches are cached](docs/adr/0008-research-fetches-are-cached.md)
9. [The trip total is in home currency](docs/adr/0009-the-trip-total-is-in-home-currency.md)
10. [Each price carries its own check](docs/adr/0010-each-price-carries-its-own-check.md)
11. [The country hub prints dated dollars](docs/adr/0011-the-country-hub-prints-dated-dollars.md)
12. [Partner listings load when the visitor taps for them](docs/adr/0012-partner-listings-load-on-tap.md)

[`GLOSSARY.md`](GLOSSARY.md) defines the words the product uses (place, band, traveller, owner, allowance) and the words to avoid. Code, copy, issues and agents all use the same terms. [`PRODUCT.md`](PRODUCT.md) sets out who it's for and the design principles, starting with "local currency first, conversion second".

## Quality

- **396 unit and component tests** (Vitest and Testing Library) and **47 end-to-end tests** (Playwright). There are about as many lines of tests as lines of code.
- **CI on every pull request:** unit tests, lint, type-check, and the end-to-end suite run against a production build.
- **The end-to-end tests stub the exchange-rate API**, so they never depend on, or call, the live service.
- **Security fixes come with a test.** An open redirect in the trailing-slash redirect was found, reproduced and fixed with a regression test, alongside an `npm audit` pass.
- **API keys stay in `.env`**, which is never committed, and the build and tests need none of them.

## How it's built

I build with AI agents. I used Cursor for most of the project, then switched back to Claude Code when I found Opus 5.5 much stronger than Grok 4.7 on this codebase. The model writes most of the code. My job is deciding what to build, keeping the design coherent and checking the result:

1. **Each piece of work starts as a GitHub issue** with acceptance criteria, labelled `ready-for-agent` or `ready-for-human` ([`docs/agents`](docs/agents)).
2. **The agent works on a branch** and opens a pull request that says what changed, why, how it was tested and how to roll it back.
3. **I read the write-up and test the change locally** before merging.
4. **The glossary and ADRs keep agents consistent** with earlier decisions, so a new session doesn't relitigate them.
5. **Every so often I run an architecture review** of the whole codebase to find modules worth deepening before they get hard to change.

## What I've learned

- **Passing the check means the quote is on the page, not that the price is right.** A Niseko restaurant menu really did list water at ¥500, while Google put a normal bottle at ¥100 to ¥150. The Google comparison is the independent check.
- **214 of 240 price checks passed across 39 runs, but that measures whether quotes were found.** The Google comparison was skipped on 22 runs, some because search credits ran out. I checked the flagged Japanese prices by hand.
- **Exact matching also fails the other way.** 22 quotes on Japanese ski-resort pages failed over formatting, such as a dropped bold marker, and passed once replaced with the live page's exact text. A flag doesn't mean the price is wrong.
- **Sources are the real limit.** One national cost-of-living page ended up supplying prices for four Colombian guides, so new runs must quote a page that names the place.
- **"Verified" promised more than the pipeline checked.** So each price now carries its own source, check date and status, rather than one verified label for the whole guide.
- **Open:** four moderate advisories remain in `vite-plugin-pwa`'s build-time dependencies. Their only fix is a downgrade of that plugin.

## What's next

- Split the research pipeline into smaller jobs, each with its own evals, and publish a guide automatically only once it clears a quality bar.
- More countries, through the same pipeline.
- A paid trip that unlocks every guide on your route.

## Run it locally

Requires Node 22, the version CI uses.

```bash
npm install
npm test
npm run dev
```

Production build, served the way Railway runs it:

```bash
npm run build
npm start
```

End-to-end tests:

```bash
npx playwright install chromium
npm run test:e2e
```

Research runs need API keys in `.env`. Tests and builds need none.

| Variable | Used for |
|---|---|
| `FIRECRAWL_API_KEY` | Searching and scraping sources in a research run |
| `SERPAPI_API_KEY` | The Google featured snippet and AI overview comparison |
| `APIFY_TOKEN` | Collecting the questions travellers search for |
| `TP_API` | Generating partner links at build. Without it, the build skips them. |
| `SITE_URL` | The canonical site address. Defaults to `https://costthere.com`. |

```bash
node scripts/country-sources.mjs <country>   # gather a country's sources once
node scripts/check-quote.mjs <url> "<quote>"  # check one quote the way a run will
npm run research -- <draft.json>              # run the checker on a drafted place
```

## Licence

No licence is granted. The code is shared for review, and all rights are reserved.
