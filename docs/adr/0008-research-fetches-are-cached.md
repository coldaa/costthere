---
status: accepted
---

# Research fetches are cached, and a country is gathered once

A city run spent a Firecrawl search it never read, then scraped and searched again on every retry. The catalogue is going to cover many more places. Sources that price several cities in one country should be fetched once, and a retry should not spend the credit again.

This narrows the fetch half of ADR 0006. A checked place is still published by a pull request, and a price is still accepted only when the quoted line can be re-fetched.

## Considered options

- Keep searching on every city run. Rejected because that search result was discarded, and the credit was spent again whenever a check failed.
- Scrape every page with Firecrawl. Rejected for pages that are already plain HTML, which is where official fares are posted. Firecrawl stays the fallback when a direct fetch is not usable text.
- Let the agent browse the sources. Rejected in ADR 0006, and still rejected: a direct fetch in the script is not the agent reading the page.

## Consequences

Scrapes and SerpAPI payloads are stored in `.cache/research`. That directory is not committed. An entry expires after 30 days. `scripts/country-sources.mjs` searches once per country and writes the pages the city drafts quote from. `scripts/place-run.mjs` does not search. It reads the cache, fetches a source URL directly, and calls Firecrawl only when that response is not usable text: too short, a PDF, or a challenge page. One pull request can carry every place finished for a country. Each place is still checked on its own, and the quoted line is still absent from the catalogue.
