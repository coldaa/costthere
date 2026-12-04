# Trip Money

Trip Money is a phone-first guide to what things cost on a trip, in the local currency, with a converter beside it. The ranges are sourced snapshots. They exist so a price on a menu or a taxi quote can be judged without converting it into a home currency first.

## Audience and offer

The first people using the converter think in pounds. The pages are not built around pounds. Each city page states prices only in the destination currency. Choosing a home currency comes later, as a preference on the converter, and the default is GBP.

A person owns a trip: their dates, and the places they are visiting in a country. They do not write the prices. The catalogue is published by us.

The first offer to sell is a Colombia trip with the buyer's own dates and a subset of the cities already in the catalogue. Japan is the first country added by the research pipeline, and only after that pipeline can recover the guides already in this catalogue.

## What stays free, and what is paid later

City pages stay free and indexable. The converter stays free, including the last saved rate when the phone is offline.

A later purchase of £5 for a trip unlocks the rest of that trip's guides, following the dates automatically, and a link the rest of the group can open. One payment covers the people on that trip. Offline use and date-following are part of the paid trip, and they are not the thing being withheld from the free converter.

City pages and emails say "Verified against {source}, sources checked {month}" for a price the checker has accepted. They do not say the price is live, or that a traveller will be charged it.

## Acquisition

The pages that can rank are the city guides, for searches such as "cost of lunch in Cartagena". Searches for a currency converter already belong to Wise and XE. The other route in is the shared trip link, sent to the people travelling together.

## Catalogue and URLs

Guides live in `data/catalogue` as JSON. A country file holds the currency. A place file holds the ranges, the context for each range, the sources, and the month the sources were checked. The production build reads that catalogue and writes one static page at `/{country}/{place}`.

There is one indexable URL per place. A home currency is not a path segment, and currency query strings are not listed in the sitemap. The same guide is not published once per currency. A converted figure, when the converter grows one, is drawn in the browser.

Publishing a new place is a pull request. The existing production build turns the new file into a page. There is no separate database.

## Research pipeline

A run researches one place. The prompts live in git. Firecrawl searches and scrapes. SerpAPI reads the featured snippet and the AI overview and compares each with the scraped price. Those pages are not scraped. A researcher drafts the place. A checker accepts a number only when it can re-fetch the quoted line from the source, and neither the snippet nor the overview contradicts it beyond the conflict multiple. That multiple starts at 2 and is a single value in the git-stored checker prompt. A price the checker does not accept is flagged for a person, and the pull request still opens. A price that is merged is verified, whether the checker or a person accepted it. A failing answer, a brief claim with no quoted line, and a band shape the catalogue validator rejects are left out of the file and flagged in the description. Each run appends a log so the accept rate is visible. Automation memory stays off. The pull request description lists each item's range, the source, and the quoted line. There is no separate orchestrator and no separate model API. Convex is not the backend for this pipeline. Grok Bot mail can start a run while this is being proved.

These eleven places are the set used to judge the pipeline before it creates a new country.

## This increment

This change is the proposal, the catalogue, and the static pages. It leaves the converter's screens as they are. It does not include a trip builder, payments, automations, or a redesign.

Accounts, a content editor, prices written by travellers, and native apps wait until a Colombia trip with the buyer's own dates has actually sold.
