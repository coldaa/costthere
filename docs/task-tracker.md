# Task tracker

## Free Colombia trip

Spec: [2026-10-26-free-colombia-trip-draft.md](superpowers/specs/2026-10-26-free-colombia-trip-draft.md). These start once that draft is accepted. Each step stays shippable, and its tests fail before the behaviour exists.

- [x] `colombia-trip.ts` and its unit tests, including Other, list order, `moveStop`, and `formatTripSpan`. No UI.
- [x] `trip-storage.ts` and its unit tests.
- [x] `tripShellHtml`, `data-place`, `TRIP_PATH`, `serveLanding`, `serve.json`, the service-worker allowlist, and the render tests. Confirm `/` is still the landing page and the sitemap is still the eleven places plus the hubs and home.
- [x] `TripEditor` and `TripPage`, and the `/trip` route. Save, reorder, remove, keep, send, named Other, the date menu, and disabled "Add a country".
- [x] The city-page callout, start or add button, and the same editor in `place-converter.tsx`.
- [x] The Colombia hub callout from storage. No `HomeRedirect`. A saved trip does not select a city on the hub.
- [x] The Playwright test in the spec, then `npm test` and `npm run test:e2e`.

## Country hub

`/{country}` is still the converter. The hub replaces that screen at the same URL, and the converter stays on the page. It is the page crawlers use to find the city guides, and it says something useful before a person picks a city: the currency, and average prices.

Which average (one figure for the country, or a typical price per city) is still open.

- [x] Publish the hub at `/colombia` and `/peru`, with the converter still on the page.
- [x] Link every catalogue city on the hub so crawlers can discover the city pages.
- [x] State the currency used in the country.
- [x] Show average prices.

## Google Search Console

Not part of the Colombia trip. Trip URLs stay `noindex` and off the sitemap. More useful once the hub links the city pages.

- [x] Add the site to Google Search Console and submit the sitemap of catalogue pages.

## Posthog analytics

Not part of the Colombia trip. When it lands, Other names from a saved trip are an input for which city guide to write next.

- [ ] Add Posthog analytics.
- [ ] On a successful trip save, emit `other_place_named` once per committed Other stop, with property `name` set to the stored display string, not the folded check string. Folded names that become a catalogue city are not Other, so they do not emit.

## Agentic price guide creation

Agents that autonomously: Determine next best price guide to make, research prices, verify them, auto-publish the page to site and add to sitemap if confident that prices are accurate or flag them for me to review if not confident. This way we can grow the site traffic cheaply and sustainably.

In cases where we cant find reputable price sources, we can explore: Using voice AI to call local restaurants/shops/etc. to ask them about their prices, potentially in return for a backlink. We could also look at using inflation figures or Big Mac Index, e.g. if a reputable price is found from a few years ago, get that and apply the growth in Big Mac prices over the period since the old price was published. [https://www.kaggle.com/datasets/mrmorj/big-mac-index-data?select=big+mac.csv](https://www.kaggle.com/datasets/mrmorj/big-mac-index-data?select=big+mac.csv)

## Paid trip

From [product-proposal.md](product-proposal.md). A later purchase, after the free trip exists. £5 for a Colombia trip with the buyer's own dates and a subset of the catalogue cities. One payment covers the people on that trip.

City pages stay free and indexable. The converter stays free, including the last saved rate when the phone is offline. Offline use and date-following belong to the paid trip, and they are not what gets withheld from the free converter. Pages and emails say "Verified against {source}, sources checked {month}" for a price the checker has accepted. They do not say the price is live, or that a traveller will be charged it.

The free trip spec already shares a link and follows dates with no payment. What remains free, and what the £5 unlocks, needs a decision before this is built.

- [ ] Charge £5 for a Colombia trip.
- [ ] Unlock the rest of that trip's guides after payment.
- [ ] Follow the dates automatically on the paid trip.
- [ ] Include a link the rest of the group can open, covered by that one payment.

## Trip budget

Show budget bands, 'budget' 'mid-range' 'luxury' and explain what you get for your money in each, e.g. a beer from a corner shop vs. a rooftop bar, or a locals menu del dia vs a tasting menu in a touristy area.

Then enable users to set their target budget for a trip, where their priorities lie for cities and categories to spend on, so that they have a target amount to spend in each location of their trip. For example, I may be really keen to go for a fancy tasting menu at this place that I found in Cartagena, but that really stretches my budget. So, at start of my trip in Bogotá, I'm going to need to aim to spend less each day so that I reach that milestone. This will help transition the app to a real travel companion and keep them coming back throughout the trip. This should help us move away from the initial currency converter or quick item lookup that I expect people will originally be searching for.

### Creation flow (thinking, Nov 2026)

The trip budget is not a single slider after the trip exists. Creation itself walks the traveller through trade-offs until they land on a target spend per stop.

1. **Stops and dates.** User inputs trip cities and dates (at least rough dates). Reuses / extends the free trip editor.
2. **Category priorities.** User chooses which elements matter to them (food, activities, accommodation). Each category has a slider; an indicative rough budget tallies up as they raise each one.
3. **Settle against trade-offs.** We show the consequences of the running total, e.g. "to get to £5k total spend you can compromise on X in place Y", or "if you really want activity Z you could cut accommodation in place Y because cheap options there are relatively nice". User slides the budget for each place accordingly until they settle on a target spend per stop / city.
4. **After create.** Show the plan. Help them book things and get their eSIM and travel money (affiliate links; see Affiliate links below). Let them view and edit spend per day / place during the trip.

Open: how much of this is free vs paid; how the running total is derived from catalogue bands; whether accommodation needs catalogue data we do not have yet.

## Home currency

The converter has a home-currency preference. The pages stay in the destination currency.

- [x] Add a home-currency preference on the converter. USD, GBP, EUR, CAD, and AUD. Browser language chooses the default, unrecognised locales and crawlers get USD, and a saved choice wins. Pages stay in the destination currency.

## Improved SEO value

- [x] conduct keyword research and competitor research on [spendsanity.com https://www.seomonitor.com/ai-visibility/uk/domain/spendsanity.com](http://spendsanity.com)
- [ ] answer questions on the page. we currently just have item and price range, which doesn't directly correlate to keywords or a question asked in a search engine or LLM
- [ ] add more detail to items (e.g. what beers, what restaurants at each price bracket, where are the expensive areas)
- [ ] organise items by category (food, transport, activities, accommodation)
- [x] consider breaking out items or categories into their own pages (e.g. /bogota/beer or /bogota/food-and-drink)

## Reconsider flow

- [x] we've got to a point where there's a converter, then trip creation, then price guide. Consider the actual JTBD and hierarchy of those jobs. At the moment if I arrive via "how much is a beer in Cartagena" I see a currency converter, then a prompt to create a trip (unclear why I need a trip), then the prices. Need to think about this in much more detail but I'd propose: Prices → Auto-convert to home currency → Explain cash calculator (how much to bring), budget tracking per stop and in-trip price helper benefits of the trip creation (needs building) → Extend converter to copy spendsanity's value score for a price

## Home city comparison

How much more/less expensive is the destination than the user's home city and is there a mental model they can use for converting.

## Affiliate links

Add an income stream via affiliate links for relevant travel products and services.

- [ ] ESIM affiliate links [https://www.airalo.com/m/resources/airalo-affiliate-program/](https://www.airalo.com/m/resources/airalo-affiliate-program/) [https://saily.com/affiliate/](https://saily.com/affiliate/)
- [ ] Fee-free card affiliate [https://wise.com/gb/affiliate-program/](https://wise.com/gb/affiliate-program/)
- [ ] Flight affiliates (first we'd need to support planning a future trip without dates, but a good way to extend budgeting to total trip budget inc. remaining amount needed to save and ideal moment to buy flights based on historic fluctuations)
- [ ] Trael money affiliate [https://www.eurochange.co.uk/affiliate-programme](https://www.eurochange.co.uk/affiliate-programme)

## After a Colombia trip has sold

Accounts, a content editor, prices written by travellers, and native apps wait until a Colombia trip with the buyer's own dates has actually sold.

- [ ] Accounts.
- [ ] A content editor.
- [ ] Prices written by travellers.
- [ ] Native apps.
