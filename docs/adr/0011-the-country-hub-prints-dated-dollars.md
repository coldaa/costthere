---
status: accepted
---

# The country hub prints dated dollars beside local prices

Each local amount in the country hub's priced sections has a US dollar figure beside it, at the day's mid-market rate, and the page names the day of that rate. Local currency stays first: the dollar figure is a translation beside it, never instead of it.

Search Console for 6 November to 3 December 2026 showed the three hubs drawing 31% of the site's impressions, mostly for "food prices in {country}" asked in a currency: "how much is a meal in peru in sol", "cost of food in colombia in u.s. dollars", "berapa yen". The United States sent the most impressions. A place page translates into the traveller's home currency in the browser, so the HTML a crawler reads had no dollar figure anywhere.

## Considered options

- Keep the hub in local currency and leave dollars to the converter. Rejected because the searches ask for the dollar figure, and the converter is not text a search engine reads.
- A fixed reference rate, updated by hand. Rejected because the dollar figures go stale between updates, while the converter on the same site shows the day's rate.
- Translate the hub into the visitor's home currency, as a place page does. Not possible in static HTML, which every visitor and crawler receives the same.

## Consequences

The rate is the day's mid-market rate from the API the converter uses. The build fetches it (`scripts/usd-rates.mjs`) and prints the static hub and the site rank at it; without the network it builds on `src/features/rates/fallback-rates.ts` and warns. The hub writes the rate it was built with into its head, and in the browser it uses whichever is newer, that or the converter's live rate, so a hub built days ago shows today's dollars once the rate loads. The hub says "Dollars at the mid-market rate of {date}", so a fallback rate is visible as old.

The dollar figures, and the site rank between countries, move with the rate even when no price changed. Railway rebuilds only on a push to `main`, so the static copy a crawler reads before scripts run carries the rate of the last deploy.

The priced sections are built in `scripts/country-hub.mjs` and the React hub renders the same HTML, so what a crawler reads before scripts run is what a traveller sees after.

The cheapest-to-most-expensive list follows the site rank. A place page's comparison still names the cheapest city by the sum of four midpoints, which leaves out a guide missing an item, so in Japan the two can name different places. Aligning them is open.
