# Free Colombia trip

Draft for the founder to react to. Working title: Trip Money. The product name is undecided, and this draft does not spend time on it.

**Status:** Accepted. Implementation follows this file. Do not commit the draft on its own.

**Goal:** From a Bogotá guide, the person can see what a trip is for, then build it: dates on this city, more cities, a place we do not publish, and the order they want. They come back to it on the same phone, and send a link that opens the same cities and dates for the other people going. The price guide follows the city for today when that city has a guide.

**Approach:** The trip is a document in the URL at `/trip?stops=...`. The owner's phone also keeps a copy in `localStorage`. A recipient sees the URL's contents. Edits update that URL so someone can send a new link. They do not sync back to anyone else's phone. There is no account, no server record, and no payment. The only editor is a modal. The trip page shows the saved document. It does not edit dates inline. Start, add, and edit all open that modal. Nothing is written until Save.

**Tech stack:** The existing Vite multi-page build, React 19, React Router 7, the `serve` static host, and the Workbox navigation routes in `src/sw.ts`. No new dependency. The editor is a native `<dialog>`. City, date, and Other-name controls match the existing city menu. They are not native `<select>` or `input type="date"`.

**This file is the spec.** Implementation later should follow it task by task, tests first.

## Global constraints

- Phone first. No account. No server-side user record for this increment.
- Catalogue stops are the five Colombia places already published: Bogotá, Palomino, Cartagena, Salento, Medellín. A trip can also name an Other place in Colombia. Other has no guide and no page. Peru stays on the existing converter and cannot be added to this trip.
- One country in this increment. The editor is a single Colombia section so a later increment can repeat that section for another country. This increment adds a disabled "Add a country" control under that section. It does not put a country field on each stop, and it does not add a second country.
- City pages stay free, indexable, and one URL per place. Trip URLs are `noindex`. A home currency is not a path segment and is not a query parameter.
- The indexed city page and the country hub at `/{country}` stay the two surfaces that already exist. The trip joins them. On Colombia pages, a callout shows the saved trip or a short benefits line, and a button opens the editor. No visual redesign of the city page or the hub.
- The offline converter stays. The free converter is not withheld.
- Pages say sources checked, or snapshot reviewed. They do not say prices are verified.
- Eleven catalogue places already exist. Do not add catalogue places. Do not run the research pipeline. Do not touch payments. Other is a label on the trip, not a new place file.
- British English in anything a person reads. No em dashes in copy or in this spec.
- Leave `ITINERARY` in `src/features/trip/itinerary.ts` in place. Its names and ids are the catalogue list. Its dates are a personal trip, and no screen uses them to choose a country or a city. The hub at `/colombia` and `/peru` already exists. A saved trip does not select a city on the hub. It drives the callout, and it drives the converter on `/trip`.

## Recommendation

Use one new single-segment route, `/trip`, with the stops in a `stops` query parameter. Keep per-stop inclusive start and end dates, the same shape the converter already uses for "which city is today". The order of the stops is the order the person set, not the order of the dates. Share that URL. Persist one trip per browser under `trip-money.colombia-trip.v1`. The URL wins on the trip page. `localStorage` wins on `/colombia` and on Colombia city pages, and only after this phone has kept the trip. Build and edit the stops in one modal. `/` stays the landing page.

---

## 1. Where the trip URL lives

**Use `/trip?stops=...`.**

`src/features/pages/place-path.ts` treats every two-segment path as a static place page:

```ts
export const PLACE_PAGE_PATH = /^\/[^/]+\/[^/]+\/?(?:\?|$)/
```

`src/sw.ts` denies that pattern on the app-shell navigation route, so the service worker fetches those URLs from the network. `scripts/render-guides.mjs` writes a real file at `dist/{country}/{place}/index.html` for each catalogue place. The current build also writes the static landing page to `home.html`: `/` and unknown single-segment paths such as `/japan` serve that landing page, while `/colombia` and `/peru` serve the app shell.

Consequences that fix the route:

| URL | What happens today | Verdict |
| --- | --- | --- |
| `/colombia/bogota` | Static guide. Service worker leaves it alone. | Leave it. |
| `/colombia/trip` | Two segments, so the service worker will not serve the app shell. `serve` has no file there, so a cold load is a 404. | Rejected. It collides with the place-page rule. |
| `/trip/bogota/2026-11-01/...` | Three or more segments miss the `serve` rewrites, so a cold load 404s. The service worker would still try to answer with the app shell after install, which is a different document from the first load. | Rejected. |
| `/colombia?stops=...` | Already the app shell. A crawler cannot be told `noindex` for the query and index the bare country URL with a static meta tag. The thing you send and the no-trip converter become the same URL. | Rejected. |
| `/trip#stops=...` | Fragments are dropped by some chat apps, and they are not the document the server returns. | Rejected. |
| A base64 blob in the query | The cities and dates are short enough to read before you send them. A blob still needs the same validation. | Rejected. |

`/trip` is one segment. `PLACE_PAGE_PATH` does not match it, and it does not collide with a file under `dist/colombia/`. It currently falls through to the static landing page, though: `serveLanding` in `vite.config.ts` treats every single segment except `colombia` and `peru` as a landing path, and the service worker's landing-page route answers it with `home.html`. Add an explicit `TRIP_PATH` for `/trip` and `/trip?…`:

```ts
export const TRIP_PATH = /^\/trip\/?(?:\?|$)/
```

Exclude `trip` in `serveLanding` the same way `colombia` and `peru` are excluded. In `serve.json`, add `{ source: '/trip', destination: '/trip/index.html' }` after the Colombia and Peru rewrites and before `{ source: '/', destination: '/home.html' }` and the `/:country([a-z]+)` landing rewrite. On the service worker, add `TRIP_PATH` to the app-shell `allowlist` next to `COUNTRY_HUB_PATH`, and add it to the landing-page `denylist` next to `PLACE_PAGE_PATH`, `STATIC_FILE_PATH`, and `COUNTRY_HUB_PATH`.

**Indexing.** Google has to be allowed to fetch the URL, and the document has to say `noindex`. `Disallow: /trip` in `robots.txt` would hide the URL from the crawler, which can leave a bare link indexed with no snippet. Do not add a `Disallow`. Do not add `/trip` to the sitemap.

Do both of these:

1. In `scripts/render-guides.mjs`, after the Vite build, write `dist/trip/index.html` as a copy of the built app shell (`dist/index.html` before it is confused with the landing page, or `dist/app-shell.html` after the landing-page plugin copies it) with `<meta name="robots" content="noindex">` inserted at the start of `<head>`. `serve` with `cleanUrls` will return that file for `/trip` and `/trip/`. The query string stays on the browser URL. The built app shell has no canonical link. Do not add one on the trip shell, so the trip does not consolidate into a city URL.
2. `TripPage` sets the same meta with `useLayoutEffect` and removes it on exit. The service worker's app-shell navigation route answers `/trip` with the precached `/app-shell.html`, which will not contain the copied meta. The effect covers that case. Precaching `dist/trip/index.html` via the existing `**/*.{html}` glob is harmless.

`App.tsx` must register `/trip` before the `*` route. The `*` route remains the small in-app home-link fallback in `HomeLink`. Cold loads of `/` and unknown single-segment paths stay on the generated landing page and never enter React. Do not add `HomeRedirect`. Do not send `/` or `/japan` to `/colombia`.

The trip shell is a post-build copy of the existing app entry, not a third Rollup input. Update the existing landing-page plugin's `serveLanding` helper and the generated `serve.json` rewrites. Do not add another Rollup input. Do not change `renderHomePage`. The landing page's "Coming soon" trip paragraphs stay until a separate pass.

Lock this with tests in `src/features/pages/place-path.test.ts` and the existing landing-page tests:

- `/trip` and `/trip?stops=bogota.2026-11-01.2026-11-04` do not match `PLACE_PAGE_PATH`.
- `/colombia/trip` does match, which is why that path is unusable.
- `/trip` matches `TRIP_PATH` and is served by the app shell. `/` and `/japan` do not match `TRIP_PATH` and keep serving the landing page.

## 2. Trip data shape

**Ordered stops. Each stop is a catalogue city or an Other place. Each stop has an inclusive `start` and an inclusive `end`, or both dates empty.**

```ts
export type CatalogueSlug = 'bogota' | 'palomino' | 'cartagena' | 'salento' | 'medellin'

export type TripStop =
  | {
      kind: 'catalogue'
      slug: CatalogueSlug
      start: string // '' or YYYY-MM-DD
      end: string // '' or YYYY-MM-DD. Never one filled and the other empty.
    }
  | {
      kind: 'other'
      name: string
      start: string
      end: string
    }

export type ColombiaTrip = {
  v: 1
  stops: TripStop[]
}
```

Catalogue names come from the Colombia rows of `ITINERARY` (`destinationsForCountry('colombia')` in `src/features/trip/itinerary.ts`). The allow-list is those five ids: `bogota`, `palomino`, `cartagena`, `salento`, `medellin`. An Other name is the text the person typed. It is not looked up in the catalogue, and it is not written into `ITINERARY`.

There is no `country` field. Every stop in this increment is in Colombia, including Other. A later country repeats the editor section and will need its own field. Do not add the field now.

**Which stop is today.** `cityForDate(trip, date)` uses `todayInTripTz()` (America/Bogota, `YYYY-MM-DD` strings) and returns the `TripStop` or `null`. Do not parse a date input with `new Date(value)`. That parses as UTC and can move the calendar day.

1. If the trip has no stop with both dates set, return the first stop in list order. An undated trip still has a place: the one at the top.
2. Otherwise ignore undated stops. Take the dated stop with the latest `start` that is still on or before `date`.
3. If every dated stop starts after `date`, return the earliest dated stop.

List order does not pick the city once any stop has dates. A person can list Cartagena above Bogotá while Bogotá's dates are earlier. Today still follows the dates.

That one rule covers the cases that matter:

- Before the first date, the earliest dated city.
- On a shared travel day (`next.start === previous.end`), both ranges contain the day, and the later start wins. That is the arriving city, the same rule as `destinationForDate` in `itinerary.ts`.
- On a gap day, the previous city by date. You have not arrived at the next one.
- After the last date, the last dated city.
- When today is an Other stop, the result is that stop. Callers that need a `DestinationId` must check `kind === 'catalogue'`. They must not substitute a nearby catalogue city.

**Canonical `stops` value.** The decoded query value, in list order. Catalogue stops use unreserved characters. An Other name may contain spaces and accented letters, so the address bar will percent-encode those characters when the query is written. Do not encode the name again inside the stops string. `URLSearchParams` encodes the whole value once. A second `encodeURIComponent` on the name turns a space into `%2520`.

```text
bogota.2026-11-01.2026-11-04~o.Santa Marta.2026-11-04.2026-11-08~salento
```

- Each stop, in list order. Dated catalogue stops are `slug.YYYY-MM-DD.YYYY-MM-DD`. Undated catalogue stops are a bare slug.
- An Other stop is `o.` plus the name, then `.YYYY-MM-DD.YYYY-MM-DD` when dated. Undated: `o.Santa Marta`.
- Separator `~`.
- Do not sort by date on encode or on decode. The modal's order is the document's order.
- Full path: `/trip?stops=` plus that string, written with `URLSearchParams` or React Router `setSearchParams`. No other parameters. If a link arrives with extra parameters, ignore them and do not write them back.
- A trip with no stops is `/trip`, with no query.
- Compare two trips with the decoded canonical string. Do not compare the raw `location.search`, because `+` and `%20` are the same space.

Parse by splitting the decoded `stops` value on `~`, then splitting each token on `.`. Decode happens only through `URLSearchParams`. Do not decode the stops string a second time, or a name that contains `%` would shift.

| Parts | Meaning |
| --- | --- |
| `bogota` | Undated catalogue stop. |
| `bogota`, `2026-11-01`, `2026-11-04` | Dated catalogue stop. |
| `o`, `Santa Marta` | Undated Other stop. The name is the second part, not a slug. |
| `o`, `Santa Marta`, `2026-11-04`, `2026-11-08` | Dated Other stop. |

Any other part count is `bad-shape`.

Cap `location.search.length` at 1024 and cap stops at 12. Five was the catalogue size. Other places, and a real route through towns we do not publish, need more rows. Twelve dated stops with short names fit. A name is at most 40 characters, and the encoded search is what the cap measures.

**Other names.** Trim, collapse internal whitespace to one space, and keep that display string. Length 1 to 40 after trim. Every character is a Unicode letter, a number, a space, an apostrophe, or a hyphen. At least one letter. `.`, `~`, `%`, and emoji fail the check.

Duplicate check for Other uses a folded name: NFD, strip combining marks, `toLocaleLowerCase('en-GB')`, collapse spaces. `Santa Marta` and `santa marta` are the same stop. Folding is only for the check. The stored name keeps the accents the person typed.

If the folded name equals a folded catalogue name, it is not an Other place.

- In the modal, on save, that row becomes the catalogue stop when that slug is not already on the trip. `Bogota` and `Bogotá` both become Bogotá, so the guide is not dropped on a spelling. If that slug is already on the trip, the row is a duplicate.
- On a hand-edited URL, do not rewrite the link. Return `use-known-city`.
- If the folded name equals a Peru catalogue name (`Cusco`, `Salkantay Trek`, and the rest), return `outside-colombia` from the modal and from the URL. Do not keep it as an Other place priced in pesos.

Matching is exact after folding. `Bogotá DC` does not become Bogotá.

**Trip date span.** `formatTripSpan(trip)` is the earliest dated `start` and the latest dated `end`, not list order. Undated stops do not move the span. Format those two calendar days the same way as `formatStopWhen`. A trip with no dated stop returns `dates not set`.

**Rejected shapes:**

- A single trip start and end plus an ordered list of cities. That cannot tell you which city today is.
- An arrival date per city and no end date. The last city has no departure, and the thing you send a friend is a range per city ("Bogotá 1 Nov to 4 Nov").
- A night count per city. A night count is a second encoding of the same ranges.
- Sorting the canonical value by start date. That would undo the order the person set.
- Duplicate visits to the same catalogue city. The personal Peru itinerary visits Cusco twice. This Colombia trip does not. One row per catalogue slug. Two Other rows are allowed when the folded names differ.
- Drag to reorder. The order is editable. The control is Move up and Move down. A drag gesture on a phone is a second implementation, and this increment does not add a library for it.
- A country field, or more than one country section, in this increment. The disabled "Add a country" control is not a second country.

## 3. Why start a trip, and the editor

The city page is static HTML from `renderPlacePage` in `scripts/render-guides.mjs`. The only client code is the converter island in `src/place-converter.tsx`, mounted on `#converter-root`. A static button cannot read `localStorage`. Extend the island. Do not add a second script.

`renderPlacePage` adds the place slug to the mount:

```html
<div id="converter-root" data-currency="COP" data-place="bogota"></div>
```

The island reads `dataset.place`. It renders the trip callout only when that slug is one of the five Colombia ids. Lima, Cusco, and the other Peru guides render the converter exactly as they do today and render no trip control.

The callout sits under the existing converter, inside the island. It does not use the `.field input` rules. Those rules are the large currency figures.

**Start, add, and edit all open the editor.** State that as the rule, not only as a table footnote. Nothing is written until Save. Cancel, Escape, and the backdrop close the dialog and drop the draft. A missing or invalid stored trip is treated as no trip. Do not delete the invalid value until the next successful write.

| Situation | Button | What opens |
| --- | --- | --- |
| No trip on this phone, city page | "Plan a trip" | The editor, with one undated Bogotá row. |
| No trip on this phone, hub | "Plan a trip" | The editor, with no rows. |
| Trip exists, without Bogotá | "Add Bogotá to your trip" | The editor, seeded with the saved stops and Bogotá appended, undated. |
| Trip already contains Bogotá, the hub, or `/trip` | "Edit trip" | The editor, seeded with the trip on that screen. |

The city name in the start and add labels comes from `ITINERARY` (`Bogotá`, `Medellín`). On `/trip`, the seed is the URL trip, which is the baseline. On the hub and the city page, the seed is the saved trip.

The callout is one button. A rounded rectangle (`--shape-lg`) with a white fill and a 2px `primary-container` yellow border, so it reads as a card against the page `surface`. Title and supporting copy sit inside it, with a chevron. The accessible name is the title. The whole card opens the editor. Do not nest a second control inside that button. "Prices for today in Medellín" stays a sibling link under the card, never inside it.

**The callout copy depends on whether this phone has kept a trip.** Opening someone else's `/trip` link does not change this. Section 4 lists the same callout on the hub.

No saved trip, or an invalid saved trip:

> Price guides and budgeting for every stop, ready to share with your travel buddies.

Then the start button for that surface.

A saved trip:

- With at least one dated stop, the card title is `Trip: 1 Nov 2026 to 18 Nov 2026`. The days come from `formatTripSpan`.
- With no dated stops, the title is `Trip: dates not set`.
- The supporting copy is "Edit cities and nights, then send it to the people going with you." Tapping the card opens the editor on the saved trip.
- If this city is missing from the saved trip, the supporting copy is "Add Bogotá to your trip" and the card opens the editor with that city appended.
- If today is a catalogue stop and this page is not that guide, a sibling line: "Prices for today in Medellín", linking to `/colombia/medellin`. Do not redirect the hub. Do not replace the guide on a city URL.
- If today is Other: "Today is Santa Marta. There's no price guide for it." No stand-in city.

Do not show the same benefits paragraph on every state. The saved-trip title and copy replace it.

**The editor is a modal `<dialog>` opened with `showModal()`.** Do not rely on the `open` attribute alone. That does not make the page behind inert. An `h2`, "Colombia trip", labels the dialog through `aria-labelledby`. Under it, one country group with `h3`: "Colombia". That country heading is the seam a later country repeats. Do not render Peru.

Trip dates sit outside the city rows. "Trip starts" and "Trip finishes" are two labelled values. Either one opens a single calendar. First tap sets the start, second tap sets the finish. If the second day is before the first, they swap. Tapping a day after a range is already set starts a new range. Empty and empty is valid. Night counts are not rewritten until both days are set. Same start and finish is zero nights.

City dates are not typed. They come from the trip start plus each city's night count, sharing the travel day with the next city, the same way `tripFromNights` encodes the URL. Changing a night count must not ask for dates again. Unassigned nights in the span stay unassigned until someone taps + on a city. + is disabled when every night in the span is already assigned. A new range with no nights assigned yet puts the whole span on the first city.

Each stop is a row, in draft order:

- Catalogue row: the place name. Other row: a "Place name" field. Choosing Other focuses that field. Until it has a name, the row is addressed as "Other" in button labels. The person types the Other city. Validation is the Other-name rule in section 2.
- A nights stepper, labelled "Fewer nights in Bogotá" and "More nights in Bogotá", with the current count between them.
- Compact icon buttons: move up, move down, and remove (bin). Accessible names stay "Move Bogotá up", "Move Bogotá down", and "Remove Bogotá". All three stay disabled until there are at least two cities. After that, up is disabled on the first row and down on the last. Swapping two rows is the whole reorder. No drag.

Under the rows, inside the Colombia group, "Add a city" uses the city-menu pattern from `DestinationPicker`: a full-width trigger, a small field label, a Fraunces value, a chevron, and a listbox on `surface-container-low` with the selected row on `primary-container`. The resting value is "Add a city". Options are the catalogue cities not already on the draft, in `ITINERARY` order, then "Other". Other is always there, including when all five catalogue cities are already on the trip. Choosing an option appends a row and returns the trigger to "Add a city". A catalogue city already on the draft is omitted, not shown as disabled. Two Other rows are a normal case. Do not use a native `<select>`.

Under the Colombia group, a compact "Add a country" control with a plus, no Country label, and no chevron. It does not add anything. Use `aria-disabled="true"` rather than the `disabled` attribute, so a phone can focus and tap it. Hover, focus, and tap fade "Coming soon" over the button and do not create a country or change the dialog height. The accessible name is "Add a country, coming soon". One Colombia section, cities and dates inside it, so a later country can repeat the section. Still no country field and no Peru section.

**The calendar matches that menu, not the browser date picker.** One calendar, never two side by side. Day targets shrink with the dialog so they stay on one row on a 320px phone. Each day button's accessible name is the calendar day, such as "1 November 2026", so a test can click it. Once set, Trip starts and Trip finishes read "1 Nov 2026". Do not mount `input type="date"`.

**Other name field.** Same surface, radius, padding, and label as the date trigger. No browser chrome. It is a text input, not a menu. The label is "Place name".

**Spacing, from values already in `src/index.css`:** 0.25, 0.4, 0.5, 0.75, 1, 1.15, 1.25, and 2rem. No one-off gaps.

- Dialog padding 1.15rem. Dialog `width: min(28rem, calc(100% - 2rem))`, `max-height: calc(100dvh - 2rem)`, and it scrolls inside.
- One Colombia group, tinted like `.guide-list`: `surface-container-low`, `--shape-lg`, padding 1rem 1.15rem. City rows sit on `surface` inside that group so the nights stepper has a clear target.
- Heading to first stop: 0.75rem. Inside a stop: 0.5rem. Between stops: 1.25rem. Last stop to "Add a city": 1rem. Colombia group to "Add a country": 1.25rem.
- Date and name triggers: `min-height: 3.25rem`, so several stops fit. The city menu on the page can stay 4.5rem. "Add a city" in the dialog uses 3.25rem.
- Focus ring matches the city menu: 3px `var(--primary)`, 3px offset.
- Menu motion uses `--duration-short` or `--duration-medium` with `--ease-emphasized`. `prefers-reduced-motion: reduce` turns the motion off.
- Backdrop dims with the existing `--shadow` token.
- Do not put these controls inside `.field` or `.field-amount`. Do not add a palette, a font, or a layout for desktop. The shell is already `min(28rem, 100%)`.

Primary, hover, focus, active, and the coming-soon state are all specified. The coming-soon control keeps the trigger surface but uses `on-surface-variant` for the label, does not open a menu, and reveals "Coming soon" on hover, focus, and tap. Errors stay the section 6 message, focused on the first bad field.

"Save trip" is the primary action. Close is a round X in the top right of the dialog, labelled "Close". There is no Cancel text button. Escape and the backdrop still drop the draft. Save is disabled when the draft and the baseline are both valid and `encodeTrip(draft)` equals `encodeTrip(baseline)`. A draft that fails validation leaves Save enabled, so the error can show. The baseline is the stored trip the editor opened with, or an empty trip when nothing valid is stored. Seeding Bogotá onto a trip that did not have it changes the encoding, so Save is enabled before any date is typed. Opening Edit and changing nothing leaves Save disabled. Removing the last stop of an existing trip changes the encoding, so Save stays enabled and the save clears the trip.

Save does two steps. First, any Other row whose folded name matches a Colombia catalogue city becomes that catalogue stop, unless the slug is already on the draft, in which case the row stays and the duplicate check fails. Then the validator runs. A failure stays in the dialog, shows the section 6 message, and focuses the first bad field. It does not navigate and does not write. A hand-edited URL does not get this conversion. It returns `use-known-city`.

On a valid save from the city page or the hub, this phone asked to keep the trip:

1. `writeStoredTrip` with the draft.
2. `location.assign(tripPath(trip))`, a full navigation. The guide and the hub are not the SPA. `localStorage` survives that load.

Dates are not required. An undated stop is a real stop.

**The same dialog is the editor on `/trip`.** The trip page does not render date inputs in the page body. "Edit trip" opens the dialog seeded from the trip on screen (the URL trip, which is the baseline). Save from that dialog follows section 5: when `kept` is true, write storage and replace the query; when `kept` is false, replace the query only. `showModal` makes the page behind inert, so "Send this trip" cannot fire on a half-edited draft.

Empty `/trip`: the no-trip benefits line from this section, then "Plan a trip", which opens the dialog with no rows. Save stays disabled until a city is added. Under that, "Read a city guide" and the five links, `/colombia/bogota` through `/colombia/medellin`, using the names on `ITINERARY`. Those links are how you read a guide. They are not the only way to add a city.

## 4. How `/colombia` follows the trip

`src/routes/CountryPage.tsx` is already the country hub: converter, typical prices, and city links. It does not pick a city. Do not add `DestinationPicker` or `PriceGuideList` to the hub. Do not call `destinationForDate` or `countryForDate` from a screen. Leave both functions in `itinerary.ts`. Their unit tests describe the old functions. They do not describe the product.

Do not change `Converter`, `PriceGuideList`, or the rate hooks, except that `DestinationPicker` gains a null value for `/trip` only.

**The hub and every Colombia city guide show one callout, driven only by the trip saved on this phone.** Opening someone else's link does not change `/colombia` or a city guide until they tap Keep. Peru gets no callout. `/colombia` does not read a `stops` query. The shareable document is `/trip`.

On the hub, the callout sits above the city list. On a city page, it sits under the converter, inside the island, as section 3 says. Copy and actions are the same rules as section 3.

Read storage once:

- **No saved trip, or an invalid saved trip.** The benefits line, then "Plan a trip" on the hub and on a city page. On a city page the editor still opens with that city already on the draft.
- **A saved trip with dates.** `Trip: 1 Nov 2026 to 18 Nov 2026`, linking to the canonical `/trip` path, plus "Edit trip".
- **A saved trip with no dates.** `Trip: dates not set`, the same link, plus "Edit trip".
- **Today is a catalogue stop, and this page is not that guide.** Add "Prices for today in Medellín" linking to that guide. The hub always shows that link when today is a catalogue stop, because the hub is not a city guide. A Medellín city page does not show a link to itself.
- **Today is Other.** "Today is Santa Marta. There's no price guide for it." No stand-in city. Do not select a catalogue city on the hub. The hub has no picker to fill.
- A person still opens Palomino by tapping the city link. That is a navigation, not a selection the hub has to remember.

`DestinationPicker` gains a null value for the trip page only. When `value` is null it shows "Choose a guide" and does not fall back to `destinations[0]`. Falling back would present another city's prices as today's place. The hub does not use this.

The trip page shows the converter for the stop `cityForDate` returns, so the shared link is useful before anyone taps Keep.

- Catalogue stop: `DestinationPicker` lists the catalogue stops on the trip, in list order. The selected id is that stop, unless the person has picked another catalogue stop on this visit. `PriceGuideList` follows the selection.
- Other stop, and the trip also has a catalogue stop: the same picker, with a null value, plus the note "No price guide for Santa Marta. The converter still uses Colombian pesos." The note stays after they pick a guide.
- Other stops only: no picker and no `PriceGuideList`. The converter and the note.
- The converter is COP either way. Other does not change the currency.

**`/` stays the landing page.** It does not read the personal dates, and it does not read the saved trip. `/peru` is the country switch or the direct URL. Unknown single-segment paths such as `/japan` stay on the landing page. Do not add `HomeRedirect`.

## 5. localStorage, the URL, and the recipient

**Key:** `trip-money.colombia-trip.v1`

**Value:** the `ColombiaTrip` JSON. Example:

```json
{
  "v": 1,
  "stops": [
    { "kind": "catalogue", "slug": "bogota", "start": "2026-11-01", "end": "2026-11-04" },
    { "kind": "other", "name": "Santa Marta", "start": "2026-11-04", "end": "2026-11-08" }
  ]
}
```

One trip per browser. A second keep replaces the first. There is no trip id, because there is no server to mint one.

`readStoredTrip` returns `{ state: 'empty' }`, `{ state: 'ok', trip }`, or `{ state: 'invalid' }`. Invalid JSON, a failed schema check, or a trip that fails the same validation as a URL is `invalid`. Do not delete the bad value until the next successful write. An invalid saved trip does not drive the Colombia callout. Treat it as no trip.

**Opening `/trip`.** Pure function `resolveOpening(search, stored)`:

| URL | Saved trip | On screen | `kept` |
| --- | --- | --- | --- |
| No `stops` parameter | empty or invalid | Empty state | false |
| No `stops` parameter | valid | The saved trip. Then `replace` the address bar with its canonical path, so it can be copied. | true |
| Valid `stops` | empty, or a different canonical encoding | The URL trip | false |
| Valid `stops` | same canonical encoding | The URL trip | true |
| Invalid `stops` | anything | An error. The saved trip is not shown in place of the broken link. | false |

`kept` means a save from the editor writes `localStorage` as well as the URL.

- While `kept` is true, a valid save writes storage and `replace`s the query via React Router (`setSearchParams`, replace, not push). The address bar is the link to send.
- While `kept` is false, a valid save updates the URL only. Closing the tab drops those edits unless the new link was sent or the person tapped Keep.
- The address bar does not change while the dialog is open. A half-chosen date is not what gets sent. "Send this trip" shares `location.href` of the last committed trip.
- "Keep on this phone" writes the URL trip to storage and sets `kept`. If a different trip was saved, it is replaced. Say so in the banner.
- Invalid URL: do not write storage. If storage has a valid trip, show a separate link, "Open the trip saved on this phone", pointing at that trip's canonical path. Do not auto-redirect. The broken link should stay visible.
- Removing the last stop and saving clears the key when `kept` is true, and `replace`s the URL with `/trip`.

The page lists each committed stop as text, in list order. Format a date from its `YYYY-MM-DD` parts. Do not pass the string to `new Date`. Undated: "Bogotá, dates not set". Dated: "Bogotá, 1 Nov 2026 to 4 Nov 2026". Other uses the typed name.

Banner copy, only when the URL carries a valid trip and `kept` is false:

- Nothing saved, or the saved value is invalid: "This trip is only in this link. Keep it on this phone to come back to it, and to use it on the Colombia pages."
- A different valid trip is saved: "This link is a different trip from the one saved on this phone. Keeping it replaces the saved trip."

No banner when they match.

**What the recipient sees.** The cities and dates from the link, in the sender's order, the converter, and the guide for today's stop when that stop has a guide. Their `localStorage` is unchanged. Their `/colombia` page and Colombia city pages are unchanged until they tap Keep. After they Keep, those pages on that phone show this copy. Edits they make do not appear on the sender's phone. Sending a new link is the update.

**Rejected:**

- URL written into `localStorage` on open. A friend's link would replace the owner's trip the moment they looked at it.
- `localStorage` shown instead of the URL. The recipient would see their own old trip, and the link would not be the trip.
- A backend, an account, or a live shared document. Out of this increment, and the wrong tool when the only shared state is a link.
- `storage` events or `BroadcastChannel`. No cross-tab live update. Reload or navigate to pick up a change.
- A home currency anywhere in the path or the query.
- Writing the URL on each date change. The dialog commits on Save.

"Send this trip" uses `navigator.share({ url: location.href, title: 'Colombia trip' })` when that function exists, and `navigator.clipboard.writeText` otherwise. The button is disabled on the empty `/trip` page.

**Later, in PostHog.** Do not add PostHog in this increment. When PostHog lands, a successful save emits `other_place_named` once per committed Other stop, with property `name` set to the stored display string, not the folded check string. That list is an input for which city guide to write next. Folded names that become a catalogue city are not Other, so they do not emit.

## 6. Validation

One validator for the URL, for storage, and for the draft in the dialog. ISO dates compare as strings. A date is real only when `YYYY-MM-DD` round-trips through `Date.UTC` (this rejects 2026-02-31 and 2026-13-01). No year window. A 2024 trip and a 2030 trip are valid.

Check order:

1. `location.search.length > 1024`, or more than 12 stops: `too-long`. Do not parse further. Do not write storage. The dialog checks the encoded length the save would produce.
2. `stops` present but empty, a token with one date and no end, a part count that is not in the table in section 2, or any other broken shape: `bad-shape`.
3. Catalogue token whose slug is `cusco`, `salkantay`, `arequipa`, `colca`, `huacachina`, or `lima`: `outside-colombia`. An Other name that folds to a Peru catalogue name: the same code.
4. Any other catalogue slug outside the five: `unknown-slug`. This does not apply to an Other name. `o.Paris` is a place we do not publish, in a Colombia trip, and it is valid.
5. A catalogue slug repeated, or two Other names that fold to the same string: `duplicate`. Do not keep the first and drop the second.
6. An Other name that is empty, too long, or has a character outside the set in section 2: `bad-name`.
7. An Other name that folds to a Colombia catalogue name, on a URL: `use-known-city`. The dialog converts that row instead, as section 2 says.
8. One of `start` or `end` set and the other empty, or a date that is not a real calendar day: `bad-date`.
9. `end < start`: `reversed`.
10. Take the dated stops, sort a copy by `start` then by list index, and if a later stop's `start` is strictly before the previous stop's `end`: `overlap`. `next.start === previous.end` is the shared travel day and is valid. The stored order does not change.

Undated stops skip the date checks. Gaps are valid. List order out of date order is valid.

Messages, for the trip page and for the dialog:

| Code | Copy |
| --- | --- |
| `too-long` | This link is too long to be a trip. |
| `bad-shape` | This link is not a trip. |
| `outside-colombia` | Cusco stays on the Peru converter. This trip is Colombia only. |
| `unknown-slug` | This link names a place the trip does not know. |
| `duplicate` | Bogotá is listed twice. |
| `bad-name` | Use a place name of up to 40 letters. |
| `use-known-city` | Bogotá already has a guide. Add Bogotá, not a new place. |
| `bad-date` | The dates for Bogotá are not a real day. |
| `reversed` | Bogotá ends before it starts. |
| `overlap` | Cartagena starts before Bogotá ends. Use the travel day as the end of one city and the start of the next. |

Use the catalogue name from `ITINERARY` when the slug is known. For a Peru slug, use that stop's existing name. For an Other stop, use the typed name. The dialog shows the message and focuses the first bad field. The trip page shows the message in place of the stop list.

Worked examples for the unit tests:

| Input | Result |
| --- | --- |
| `bogota.2026-11-01.2026-11-04~cartagena.2026-11-04.2026-11-08` on 2026-11-04 | Cartagena |
| Same trip on 2026-11-03 | Bogotá |
| Same trip on 2026-10-31 and on 2026-11-10 | Bogotá, then Cartagena |
| `bogota.2026-11-01.2026-11-02~cartagena.2026-11-05.2026-11-08` on 2026-11-03 | Bogotá (the gap) |
| `cartagena.2026-11-04.2026-11-08~bogota.2026-11-01.2026-11-04` on 2026-11-02 | Bogotá. Encode then decode keeps Cartagena first. |
| `bogota` on any date | Bogotá |
| `o.Santa Marta` on any date | That Other stop. The canonical string still starts with `o.Santa Marta`. |
| `bogota.2026-11-04.2026-11-01` | `reversed` |
| `bogota.2026-11-01.2026-11-06~cartagena.2026-11-04.2026-11-08` | `overlap` |
| `cusco.2026-11-01.2026-11-04` | `outside-colombia` |
| `o.Cusco` | `outside-colombia` |
| `paris.2026-11-01.2026-11-04` | `unknown-slug` |
| `o.Paris` | A valid Other stop |
| `o.Bogotá` | `use-known-city` |
| `bogota.2026-11-01.2026-11-04~bogota.2026-11-08.2026-11-10` | `duplicate` |
| `o.Santa Marta~o.santa marta` | `duplicate` |
| `bogota.2026-02-31.2026-03-02` | `bad-date` |
| `o.` and `o.This name is deliberately longer than forty characters` | `bad-name` |
| 13 stops, or a search string longer than 1024 characters | `too-long` |

## 7. Files and tests

### Create

`src/features/trip/colombia-trip.ts`. Pure module. No React, no `localStorage`.

- Types above.
- `COLOMBIA_SLUGS` derived from `destinationsForCountry('colombia')`.
- `MAX_TRIP_SEARCH_LENGTH = 1024`, `MAX_STOPS = 12`, `MAX_OTHER_NAME_LENGTH = 40`.
- `encodeTrip(trip): string`. Empty stops encode as `''`. Order is list order.
- `tripPath(trip): '/trip' | '/trip?stops=...'`. Builds the query with `URLSearchParams`.
- `decodeTripSearch(search: string): DecodeResult`. Reads `stops` through `URLSearchParams`.
- `cityForDate(trip, date): TripStop | null`.
- `addCatalogueStop(trip, slug): AddResult`. Appends an undated catalogue row, or `{ ok: false }` for an unknown slug, a Peru slug, or a slug already present.
- `addOtherStop(trip, name): AddResult`. Appends, or returns `bad-name`, `use-known-city` (with the catalogue slug), `outside-colombia`, or `duplicate`. Does not convert a known city itself. The dialog does that.
- `moveStop(trip, index, direction: -1 | 1): ColombiaTrip`. No-op at the ends.
- `removeStop(trip, index): ColombiaTrip`.
- `withStopDates(trip, index, start, end): { ok: true, trip } | { ok: false, code }` for the date triggers. On success, list order is unchanged.
- `resolveOpening(search: string, stored: ColombiaTrip | null): OpenedTrip`.
- `formatStopWhen(stop): string` for the read-only line ("Bogotá, 1 Nov 2026 to 4 Nov 2026", or "Bogotá, dates not set"). Build it from the date parts.
- `formatTripSpan(trip): string` for the callout ("1 Nov 2026 to 18 Nov 2026", or "dates not set"). Earliest dated start and latest dated end.

`src/features/trip/colombia-trip.test.ts`. The table in section 6, plus:

- Encode then decode returns the same canonical string, including an Other name with a space and an accent, and including a list that is not in date order.
- `tripPath` round-trips through `URLSearchParams` without `%2520`.
- `addCatalogueStop` twice for Bogotá does not duplicate. `addCatalogueStop(trip, 'cusco')` fails.
- `addOtherStop(trip, 'Bogotá')` returns `use-known-city` and `slug: 'bogota'`. `addOtherStop(trip, 'Cusco')` returns `outside-colombia`. `addOtherStop(trip, 'Santa Marta')` appends.
- `moveStop` swaps neighbours and leaves `cityForDate` on a covered day unchanged.
- `resolveOpening` for the five rows in section 5. Compare trips with `encodeTrip`, not object identity.
- `cityForDate` on an empty stop list returns null.
- `formatTripSpan` on a trip whose first stop is later than its last stop still uses the earliest start and the latest end. An undated trip returns `dates not set`.

`src/features/trip/trip-storage.ts`.

```ts
export const COLOMBIA_TRIP_STORAGE_KEY = 'trip-money.colombia-trip.v1'

export function readStoredTrip(storage: Pick<Storage, 'getItem'>): StoredTripRead
export function writeStoredTrip(trip: ColombiaTrip, storage: Pick<Storage, 'setItem'>): void
export function clearStoredTrip(storage: Pick<Storage, 'removeItem'>): void
```

Default the argument to `localStorage` in the browser callers. Tests pass a `MemoryStorage` object. `readStoredTrip` runs the same validator as `decodeTripSearch` on the parsed JSON when the shape looks like a trip, or otherwise returns `invalid`. A value that is not JSON is `invalid`. A missing key is `empty`.

`src/features/trip/trip-storage.test.ts`. Round-trip a trip with one catalogue stop and one Other stop. Missing key is empty. `'{'` is invalid. A stored Peru slug is invalid. A stored Other name that folds to Bogotá is invalid. `clearStoredTrip` then read is empty.

`src/components/TripEditor.tsx`. The dialog from section 3. Props: `baseline`, `draft` seed, `onSave(trip)`, `onCancel`. The parent decides whether save writes storage. The dialog does not touch `localStorage` itself. City, date, and Other-name controls live here. "Add a country" lives here.

`src/components/TripCallout.tsx`. The callout from sections 3 and 4. Props: the stored read, the current page (`hub` or a Colombia slug), and the open-editor callback. It does not open the dialog itself beyond calling that callback.

`src/routes/TripPage.tsx`. The screen:

- Same `app-shell` and masthead spacing as `CountryPage`. Wordmark links to `/`, using the existing `.wordmark` treatment. The page heading is "Colombia trip". `document.title` becomes "Colombia trip". Do not change the hub's CostThere wordmark.
- `CountrySwitch` with `country="colombia"`, so Peru is still one tap and still the Peru page.
- The read-only stop list from `formatStopWhen`. "Edit trip" opens `TripEditor`. On the empty state, the benefits line and "Plan a trip" open it with no rows, then the guide links from section 3.
- The keep banner when section 5 says so. Button: "Keep on this phone".
- "Send this trip".
- Then the existing `FreshnessBanner`, `Converter` (COP, same `useRates` path as `CountryPage`), and the guide block from section 4. The selected id starts from `cityForDate` for `todayInTripTz()`.
- Do not introduce the word "verified".

### Modify

`src/app/App.tsx`. Add `<Route path="/trip" element={<TripPage />} />` above the `*` route. Leave `HomeLink` on `*`. Do not add `HomeRedirect`.

`src/routes/CountryPage.tsx`. On Colombia only, render `TripCallout` above the city list. Call `readStoredTrip` from the storage module. Peru is unchanged. Do not add `initialDestination`. Do not add `DestinationPicker` or `PriceGuideList` to the hub.

`src/components/DestinationPicker.tsx`. Allow `value: DestinationId | null`. Null shows "Choose a guide" and does not fall back to the first destination. No other change to the menu. The hub does not use this. `/trip` does, when today is Other and the trip also has a catalogue city.

`src/place-converter.tsx`. The callout, the start or add button, and `TripEditor` from section 3. Import the trip helpers and the names from the itinerary module. On save, write storage and assign `tripPath`.

`src/features/pages/place-path.ts`. Export `TRIP_PATH`. Do not fold `/trip` into `COUNTRY_HUB_PATH`.

`src/sw.ts`. Add `TRIP_PATH` to the app-shell `allowlist` and to the landing-page `denylist`.

`vite.config.ts`. Exclude `trip` in `serveLanding`.

`scripts/render-guides.mjs`.

- `data-place` on `#converter-root`.
- Export `tripShellHtml(indexHtml)`. If the string already contains `name="robots"`, throw. Insert `<meta name="robots" content="noindex">` immediately after `<head>`.
- `renderDist` writes `dist/trip/index.html` from the built app shell.
- In `serve.json`, add the `/trip` rewrite before `/` and `/:country([a-z]+)`.
- Sitemap output is unchanged. It lists the eleven places, the two country hubs, and `/`. It does not list `/trip`.
- Do not change `renderHomePage`.

`src/data/price-guides/render.test.ts`.

- Bogotá HTML contains `data-place="bogota"`, contains `data-currency="COP"`, and does not contain `noindex`.
- `tripShellHtml` on a fixture `<html><head><title>Trip Money</title></head><body></body></html>` contains `name="robots" content="noindex"`.
- `renderSitemap` does not contain `/trip`.
- Generated `serve.json` rewrites `/trip` to `/trip/index.html`.

`src/features/pages/place-path.test.ts`. The assertions in section 1.

`src/index.css`. One block for the new controls, using the existing surface tokens, radius, type, and the spacing values in section 3. Match `.destination-trigger` and `.destination-menu`. Date and name triggers are 3.25rem. Do not style a native date input or a native select as a substitute.

`e2e/trip-money.spec.ts`. One new test, beside the existing Frankfurter stub. Use `todayInTripTz()` from `src/features/trip/itinerary.ts` so the test is still right after 26 October 2026. Fixed dates that are not "today" belong in the unit tests, not in a clock hook. Other, reorder, and "Add a country" stay in the unit tests. The date interaction taps a day, then a later day, on the one calendar, rather than filling a native date input. Same-day is zero nights, so the e2e range is today then tomorrow.

```ts
test('a shared link opens Bogotá for the day you set', async ({ page, browser, request }) => {
  const today = todayInTripTz()
  const tomorrow = addDays(today, 1)
  const todayName = formatDayName(today)

  const tripShell = await request.get('/trip')
  expect(tripShell.ok()).toBeTruthy()
  expect(await tripShell.text()).toContain('name="robots" content="noindex"')

  const bogotaDoc = await request.get('/colombia/bogota')
  expect(await bogotaDoc.text()).not.toContain('noindex')

  await page.goto('/colombia/bogota')
  await expect(page.getByText('Price guides and budgeting for every stop')).toBeVisible()
  await page.getByRole('button', { name: 'Plan a trip' }).click()
  const dialog = page.getByRole('dialog', { name: 'Colombia trip' })
  await dialog.getByRole('button', { name: todayName }).click()
  await dialog.getByRole('button', { name: formatDayName(tomorrow) }).click()
  await dialog.getByRole('button', { name: 'Save trip' }).click()
  await expect(page).toHaveURL(new RegExp(`/trip\\?stops=bogota\\.${today}\\.${tomorrow}$`))
  await expect(page.getByRole('button', { name: 'Price guide Bogotá' })).toBeVisible()
  await expect(page.getByText('COP 12,000 to 22,000')).toBeVisible()

  const shareUrl = page.url()
  const guest = await browser.newContext()
  const guestPage = await guest.newPage()
  await guestPage.goto(shareUrl)
  await expect(guestPage.getByRole('button', { name: 'Price guide Bogotá' })).toBeVisible()
  await expect(guestPage.getByText('COP 12,000 to 22,000')).toBeVisible()
  await expect(guestPage.getByRole('button', { name: 'Keep on this phone' })).toBeVisible()
  expect(await guestPage.evaluate(() => localStorage.getItem('trip-money.colombia-trip.v1'))).toBeNull()
  expect((await guestPage.locator('body').innerText()).toLowerCase()).not.toContain('verified')
  await guest.close()
})
```

`formatDayName` is a test helper that turns `YYYY-MM-DD` into the day's accessible name, such as "27 October 2026". Build it from the date parts. Do not pass the string to `new Date`.

Bogotá's casual lunch is the only Colombia guide at COP 12,000 to 22,000 (`data/catalogue/places/colombia/bogota.json`). Medellín and Palomino are 12,000 to 18,000. That line is the check that the guide followed the city.

Leave the existing home tests. They already assert that `/` is the landing page, that unknown paths such as `/japan` stay on that page, and that `/` does not look up rates. Do not change them to expect `/colombia`. Leave the existing Colombia conversion test. It already treats `/colombia` as a hub.

The offline test and the Peru switch test stay as they are. Run `npm test` and `npm run test:e2e`. Do not add a Playwright project beyond the existing Pixel-sized one.

### Leave untouched

- `src/features/trip/itinerary.ts` and `itinerary.test.ts`, apart from importing them. The personal dates stay in the file. No screen reads them. Do not delete `countryForDate` or `destinationForDate` in this increment.
- `src/components/Converter.tsx`, `PriceGuideList.tsx`, `CountrySwitch.tsx`, the rate modules, the catalogue JSON, `robots.txt` generation (`Allow: /` stays), `renderHomePage`, and the manifest name.

## 8. Non-goals

- Payments, a £5 unlock, or gating any guide. Every Colombia guide on `/colombia` stays reachable.
- Accounts, login, or a server-side user record.
- Live collaboration. A new link is how an edit travels.
- Peru stops on this trip. Peru remains a country page. Peru pages get no callout.
- A second country, or a country field on the stop. The disabled "Add a country" control is in the modal. Tapping it does not add a country.
- New catalogue places, Japan, or any research automation. Other does not create a place file or a URL.
- A price guide, a page, or a currency other than COP for an Other place.
- Drag to reorder, and a library to support it.
- Search Console, sitemap entries for trips, or currency variants of a URL.
- Replacing the hub. `/{country}` is already the country's cities, with the converter on the page. This increment adds the callout on Colombia. It does not add a picker that selects a city from the trip.
- A visual redesign of the city page or the country hub.
- Renaming the product, the package, the manifest, or the CostThere wordmark.
- Multiple saved trips, a return visit to the same catalogue city, cross-tab sync, and a year cap on dates.
- Withholding the converter when offline, or when there is no trip.
- PostHog, and the `other_place_named` event, until that increment.
- Sending `/` to `/colombia`.

## Implementation order, once this draft is accepted

Each step keeps the app shippable. Tests for that step fail before the behaviour exists. No step needs a new library.

1. `colombia-trip.ts` and its unit tests, including Other, list order, `moveStop`, and `formatTripSpan`. No UI.
2. `trip-storage.ts` and its unit tests.
3. `tripShellHtml`, `data-place`, `TRIP_PATH`, `serveLanding`, `serve.json`, the service-worker allowlist, and the render tests. Confirm `/` is still the landing page and the sitemap is still the eleven places plus the hubs and home.
4. `TripEditor` and `TripPage`, and the `/trip` route. Save, reorder, remove, keep, send, named Other, the date menu, and disabled "Add a country".
5. The city-page callout, start or add button, and the same editor in `place-converter.tsx`.
6. The Colombia hub callout from storage. No `HomeRedirect`. A saved trip does not select a city on the hub.
7. The Playwright test above, then `npm test` and `npm run test:e2e`.

## Assumptions that change this plan

These are decisions, not leftovers. If you disagree with one, the files above change in the way noted.

1. **`/` stays the landing page, and ignores a saved trip.** It does not read the personal dates. `/peru` is the country switch or the direct URL. Unknown paths stay on the landing page. If `/` should open the country of a saved trip, that is a new client page, not `HomeRedirect`.
2. **A gap day stays on the previous city.** If a gap should show no automatic city, `cityForDate` returns null for those dates. The unit table's 3 November case changes. The hub still does not select a city. `/trip` would then show the Other-or-empty converter state.
3. **The hub never selects a city from the trip.** Personal dates are not a fallback. A saved trip drives the callout, including an undated trip's span reading `dates not set`, and it drives `/trip` via `cityForDate`. If the hub should open today's guide, that is a navigation, not a picker value, and it fights the hub as a country index.
4. **The recipient's `/colombia` does not follow the link until they tap Keep.** The link itself shows the converter on `/trip`. If a shared link should also drive `/colombia` with no tap, the stops have to live on the country URL as well, which section 1 rejected.
5. **Opening someone else's link does not overwrite this phone.** The trip page and the Colombia pages can disagree for that visit, on purpose. If looking at a link should become the saved trip immediately, drop the banner and write storage inside `resolveOpening`, and delete the guest assertion that `localStorage` is null.
6. **One trip per phone, and a shared travel day is the only legal overlap.** A second visit to Bogotá, or a free overlap resolved by "arriving wins" with no error, changes the catalogue duplicate check and the overlap check. Two different Other names are not a second visit.
7. **Peru guides get no add control at all.** If they should show a sentence such as "Peru stays on the converter", the island renders that sentence for Peru slugs. The pure refusal stays either way.
8. **No year window.** If dates should be limited, add the bounds in the validator and one unit row. Nothing else moves.
9. **The callout is the offer.** With no trip, the benefits line is keeping the cities and dates, opening today's prices on return, and sending the trip. With a trip, the span and "Edit trip" replace that line. If only one of those is the offer, shorten the line. Start and add still open the editor. The first button does not say "Add to my trip" without opening it.
10. **Dates are optional at save.** The dialog has the triggers. If a trip cannot be saved until every stop has both dates, disable Save until then and drop the undated token.
11. **List order is the order in the link.** Dates do not re-sort it. If a dated trip should snap back to date order on save, `encodeTrip` sorts again and the move buttons only apply while dates are empty.
12. **Other is a named place with no guide and no page.** The converter uses COP. A typed name that folds to a catalogue city becomes that city on save. A URL that does the same is an error, not a rewrite. If Other should be refused until a guide exists, delete the menu option and the `o.` token.
13. **The disabled "Add a country" control is in this modal.** A second country is not. If the next country ships in this same increment, each stop gains a country, the currency follows the stop, the control is enabled, and assumption 7 no longer holds.
14. **One editor.** `/trip` lists stops and opens the dialog. It does not edit dates in the page. If the trip page should keep inline date inputs as well, the dialog is only the city-page step and the read-only list goes.
15. **Reorder is Move up and Move down.** If the control should be drag, this increment grows a gesture and, unless it is written by hand, a dependency. The order in the data model stays either way.
16. **Today as Other does not select a stand-in city.** The Colombia callout says so, and `/trip` shows the note and waits for a pick. If today-as-Other should open the nearest catalogue guide, the callout's "Prices for today" line would have to name that stand-in and say the prices are not for the Other place.
17. **The country hub already exists.** `/{country}` is the country's cities, with the converter on the page. This increment adds the Colombia callout. It does not put a trip-selected city on that screen. The personal dates still do not come back as the thing the hub falls through to.
