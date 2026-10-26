# Task tracker

## Free Colombia trip

Spec: [2026-10-26-free-colombia-trip-draft.md](superpowers/specs/2026-10-26-free-colombia-trip-draft.md). These start once that draft is accepted. Each step stays shippable, and its tests fail before the behaviour exists.

- [ ] `colombia-trip.ts` and its unit tests, including Other, list order, and `moveStop`. No UI.
- [ ] `trip-storage.ts` and its unit tests.
- [ ] `tripShellHtml`, `data-place`, and the render tests. Confirm the sitemap is still the eleven places.
- [ ] `TripEditor` and `TripPage`, and the `/trip` route. Save, reorder, remove, keep, and send.
- [ ] The city-page value line, button, and the same editor in `place-converter.tsx`.
- [ ] `HomeRedirect` to `/colombia`, and `CountryPage` with no personal-date default. A saved trip selects today's city, including the Other note and the null picker value.
- [ ] The Playwright test in the spec, then `npm test` and `npm run test:e2e`.

## Country hub

`/{country}` is still the converter. The hub replaces that screen at the same URL, and the converter stays on the page. It is the page crawlers use to find the city guides, and it says something useful before a person picks a city: the currency, and average prices.

Which average (one figure for the country, or a typical price per city) is still open.

- [x] Publish the hub at `/colombia` and `/peru`, with the converter still on the page.
- [x] Link every catalogue city on the hub so crawlers can discover the city pages.
- [x] State the currency used in the country.
- [x] Show average prices.

## Google Search Console

Not part of the Colombia trip. Trip URLs stay `noindex` and off the sitemap. More useful once the hub links the city pages.

- [ ] Add the site to Google Search Console and submit the sitemap of catalogue pages.

## Umami analytics

Not part of the Colombia trip. What to measure is still open.

- [ ] Add Umami analytics.

## Paid trip

From [product-proposal.md](product-proposal.md). A later purchase, after the free trip exists. £5 for a Colombia trip with the buyer's own dates and a subset of the catalogue cities. One payment covers the people on that trip.

City pages stay free and indexable. The converter stays free, including the last saved rate when the phone is offline. Offline use and date-following belong to the paid trip, and they are not what gets withheld from the free converter. Pages and emails say "sources checked {month}". They do not say the prices have been verified.

The free trip spec already shares a link and follows dates with no payment. What remains free, and what the £5 unlocks, needs a decision before this is built.

- [ ] Charge £5 for a Colombia trip.
- [ ] Unlock the rest of that trip's guides after payment.
- [ ] Follow the dates automatically on the paid trip.
- [ ] Include a link the rest of the group can open, covered by that one payment.

## Home currency

Choosing a home currency comes later, as a preference on the converter. The pages stay in the destination currency.

- [ ] Add a home-currency preference on the converter. Default to GBP.

## After a Colombia trip has sold

Accounts, a content editor, prices written by travellers, and native apps wait until a Colombia trip with the buyer's own dates has actually sold.

- [ ] Accounts.
- [ ] A content editor.
- [ ] Prices written by travellers.
- [ ] Native apps.
