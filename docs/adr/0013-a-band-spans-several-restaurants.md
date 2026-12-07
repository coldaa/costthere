---
status: accepted
amends: 0012
---

# A band spans several restaurants

A lunch or dinner band can be set from several restaurants' own pages rather than one. Each restaurant is a point on the band: its page, its own low and high, the date its quoted line was re-fetched and how it was checked. The band runs from its lowest point to its highest and has no source of its own. Its card says "Verified against {A} ({price}), {B} ({price}) and {C} ({price}), {newest date}".

One menu is one data point. Under ADR 0012 a band named one page, so a single dish at a single restaurant set the band, and the mid-range band sets the country averages and the day total. In Cali one vegetable chaufa moved Colombia's average lunch by 22% and put the mid-range lunch above the mid-range dinner.

## How the points are chosen

- Each restaurant passes the rating screen in `venue-input`: rated 4.0 or more by Google; under 50 ratings only when an independent guide figure agrees.
- Google's per-person price labels, where a run has them, are a cross-check on the band and are never cited: the checker cannot fetch Google Maps, and Google's terms keep its data off our pages.
- A guide figure (Numbeo, a travel guide) may be one of the points.

## Considered options

- One cited restaurant per band, with the other data points in the research note. Rejected: the page would show one restaurant's price as the band.
- Averaging the points into a single figure. Rejected: the band is a range a traveller can expect to pay, and every number on the page must appear in a quoted line.

## Consequences

A draft may give a band several quotes; each carries its own `low` and `high`, which must appear in that quote, and the band must equal their span. `place-run.mjs` writes `points` on a band quoted more than once and flags the item if any point fails to re-fetch. A band is traced when every point names its page and check date; the sitemap counts point dates. A band carries either a source or points, never both, and at least two points.
