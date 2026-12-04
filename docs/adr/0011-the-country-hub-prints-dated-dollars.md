---
status: accepted
---

# The country hub prints dated dollars beside local prices

Each local amount in the country hub's priced sections has a US dollar figure beside it, at the reference rate, and the page names the day of that rate. Local currency stays first: the dollar figure is a translation beside it, never instead of it.

Search Console for 6 November to 3 December 2026 showed the three hubs drawing 31% of the site's impressions, mostly for "food prices in {country}" asked in a currency: "how much is a meal in peru in sol", "cost of food in colombia in u.s. dollars", "berapa yen". The United States sent the most impressions. A place page translates into the traveller's home currency in the browser, so the HTML a crawler reads had no dollar figure anywhere.

## Considered options

- Keep the hub in local currency and leave dollars to the converter. Rejected because the searches ask for the dollar figure, and the converter is not text a search engine reads.
- Fetch a live rate at build time. Rejected because the build would need the network, and every deploy would move the figures while no price changed.
- Translate the hub into the visitor's home currency, as a place page does. Not possible in static HTML, which every visitor and crawler receives the same.

## Consequences

The rate is `src/features/rates/fallback-rates.ts`, the same reference rate the site rank uses, and the dollar figures move only when that file is updated. The hub says "Dollars at the reference rate of {date}", so an old rate is visible as old.

The priced sections are built in `scripts/country-hub.mjs` and the React hub renders the same HTML, so what a crawler reads before scripts run is what a traveller sees after.

The cheapest-to-most-expensive list follows the site rank. A place page's comparison still names the cheapest city by the sum of four midpoints, which leaves out a guide missing an item, so in Japan the two can name different places. Aligning them is open.
