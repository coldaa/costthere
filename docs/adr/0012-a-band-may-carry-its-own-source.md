---
status: accepted
amends: 0010
---

# A band may carry its own source

A band can be quoted from its own page. When a draft quotes one band of an item on its own, it quotes every band: each band then names its source, the date its quoted line was last re-fetched, and how it was checked, and its card says "Verified against {source}, {date}" inside that band. The item has no source of its own. A band's low and high must both appear in that band's own quoted line.

Restaurant menus are the best evidence for lunch and dinner, and no one menu spans a place's budget and mid-range meals: in Hakuba a focaccia at the station counter and a burger in Echoland come from two pages. Under ADR 0010 an item named one page, so the choice was a band set from a single article, one restaurant per item, or a separate `restaurant-<name>` item for each menu. Separate items split the guide into single-venue cards that a traveller has to add up themselves; the traveller judges "lunch", and the restaurant is what makes that band believable.

## Considered options

- A `restaurant-<name>` item per menu. Rejected: it fragments the guide and leaves lunch and dinner on older, vaguer sources.
- One restaurant per item, named in its context. Rejected because a single menu cannot show the gap between a budget and a mid-range meal.
- Show the restaurant's Google star rating beside its band. Rejected for now: the rating would come from scraping Google Maps, which Google's terms do not allow. The Places API is the route if ratings are wanted, with Google's attribution and its caching limits.

## Consequences

A draft quote may carry `band`. `place-run.mjs` re-fetches every band's quote, flags the item when any one fails, and writes provenance onto each band that re-fetched. An item counts as checked on the page footer when it names its source or when every band does; the sitemap `lastmod` counts band check dates. The search-price conflict check still runs once on the item's whole span. An item whose bands share one page keeps the single item-level quote, as before.
