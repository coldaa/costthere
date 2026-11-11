---
status: accepted
supersedes: 0007
---

# Each price carries its own check

A price names the page it was quoted from, the date its quoted line was last re-fetched, and how it was checked. The card shows that line: "Verified against {source}, {date}" when the checker accepted it, "Checked by hand against {source}, {date}" when a person merged it over a flag. A price whose quote was never re-fetched shows no source line, and the page footer counts those prices instead of calling them verified.

Provenance is the site's one advantage over forum threads and aggregators, which give several numbers for the same fare with no source or date. One "verified" sentence per page, dated to the month, promised more than the checker did: flagged prices read the same as accepted ones, and 22 of 39 runs skipped the search-price check.

The sitemap `lastmod` is the newest per-price check date, so it moves only when a quote is re-fetched.

## Considered options

- Keep one sentence per page (ADR 0007). Rejected because it hides which prices were flagged and makes every price on the page look as fresh as the newest one.
- Hide hand-checked prices. Rejected because a person's review against the source is real evidence; the page should say what kind it is.
- Show whether the search-price conflict check ran. Rejected for the page because travellers cannot act on it. `searchChecked` is stored on the item so the pipeline can re-run the check when search quota allows.

## Consequences

`scripts/place-run.mjs` writes `source`, `checked`, `check` and `searchChecked` onto every re-fetched item. `scripts/item-provenance.mjs` backfilled the existing catalogue from `research/run-log.md`, using the commit date of each log record as its check date. Colca and the Salkantay package were never run through the checker, so they have no source line until they are.
