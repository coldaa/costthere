# CostThere

A phone-first guide to what a trip will cost before the traveller arrives, in that place's currency, with the home-currency translation beside it. Judging a local price is part of knowing that cost. Success is knowing the cost, and seeing which place the trip is in today.

## Product

**CostThere**:
The product, at costthere.com. A phone-first guide the traveller reads to judge a local price. It is not a bank app and not a booking site.
_Avoid_: Trip Money, currency converter, Wise, XE, paper guide

**Traveller**:
The person using CostThere. They think in a home currency, they own the trip, and they do not write the prices.
_Avoid_: user, account, customer, client

**Owner**:
Whoever holds a trip document: the link, or the kept copy on a phone. There is no account and no server record of who that is.
_Avoid_: user, account, login

**Allowance**:
How many place guides this browser may read before further place guides are locked, including a guide opened from search. Opening a stop's guide spends it. A browser that has not stored an allowance has not spent it. The published guide stays on the page either way.
_Avoid_: free tier, meter, paywall, account

## Places

**Country**:
A country we publish places for. Each country has one local currency and a hub of its places. Currently Colombia, Peru, and Japan; more countries will be added.
_Avoid_: destination country, market

**Place**:
A named location we publish a guide for. A place is exactly one of a city, a trek, or a ski resort. The published places are the catalogue.
_Avoid_: destination, location, attraction

**City**:
A place you stay in a town. Bogotá is a city; Salkantay Trek is not.
_Avoid_: destination, stop (a stop is a stay on a trip, not the published place)

**Trek**:
A place that is a multi-day trail, not a town stay. Salkantay Trek and Colca Canyon are treks.
_Avoid_: hike, tour, city

**Ski resort**:
A place you stay in to ski, with its own basket that includes a lift pass and ski hire. Niseko and Hakuba are ski resorts, not cities.
_Avoid_: resort, ski town, mountain, city

**Catalogue**:
The published set of countries and places. We write it. Travellers do not. It grows by publishing places and the items in their guides. An Other name is a request for a place, not a place until we publish it.
_Avoid_: database, CMS, content library

**Local currency**:
The currency of the country a place is in. A range is stated in this currency, with the home-currency translation beside it, never instead of it. Currently COP, PEN, and JPY.
_Avoid_: destination currency, foreign currency, target currency

## Prices

**Price guide**:
The sourced typical prices for one place, shown on that place's page. Not a live menu.
_Avoid_: price list, cost of living, verified prices

**Range**:
The typical low and high for one item, stated in local currency, with the home-currency translation beside both ends. A line of context says what that span means on the ground.
_Avoid_: price, quote, live price

**Band**:
Budget, mid-range, or luxury for one item: a real low and high in local currency, and a line on the kind of place and the area that money buys. A banded item is mid-range plus at least one of budget or luxury. One band is not a band: a single typical price stays one range, and a banded item has no separate range.
_Avoid_: tier, level, price point, trip budget, verdict, venue list

**Daily spend**:
The traveller's own sum of the bands and ranges they added from one place's guide, as a low and high for one day there. It is stored in the browser per place. When the kept trip has nights in that place, the page multiplies the day by those nights. It is not a trip budget and it is not sent with the trip link. The trip total adds these up.
_Avoid_: budget, basket, cart, estimate

**Item**:
One thing a traveller judges, such as a coffee, a lunch, a short taxi, or a named activity or meal. Cities, treks, and ski resorts use different baskets, and a basket gains an item when travellers judge something it does not yet name.
_Avoid_: SKU, product, category

**Offer**:
A partner product a traveller will need to buy, such as an eSIM for a country. It sits at the bottom of a place's price guide, once per country on the trip page, and on the country page, looking like an item and labelled as a partner link. It is not an item: we do not source its price, it cannot be added to daily spend, and it is not in the trip total. Its price runs from a small plan to a mid-size plan, and the card says which plan each end buys. It is not a range: it is the partner's price converted to home currency at the reference rate, with no local currency. Every page that shows an offer has its own link, so we can tell which page sent the traveller.
_Avoid_: item, ad, deal, affiliate item

**Heading**:
A label grouping items inside one guide. It is not a page and it has no URL.
_Avoid_: category, section page

**Answer**:
The lede on a place page that has one: a few sentences on how expensive that place is for a tourist, in local currency. It does not repeat the lows and highs printed in the guide. The trip page does not show it.
_Avoid_: FAQ, intro, price list

**Country answer**:
The lede on a country hub: what a meal, a coffee and a beer cost on average across the country's guides, in local currency with a dated dollar figure beside each, and which place is cheapest and which most expensive by site rank. It is calculated from the catalogue, not written.
_Avoid_: FAQ, intro, summary

**Brief**:
Sourced sentences on a place page about tourism in that place: how prevalent it is in the local economy, and how many tourists visit. It is not the answer. The trip page does not show it.
_Avoid_: background, overview, about

**Comparison**:
The block on a place page that states the country average and the cheapest city. It is calculated from the catalogue. The trip page does not show it.
_Avoid_: ranking, league table

**Expense section**:
The "How expensive is {place}?" block on a city page. It holds sourced sentences on costs the guide does not price, mainly beds and local taxes, then the site rank. Treks do not have one. The trip page does not show it.
_Avoid_: cost of living, FAQ

**Site rank**:
Where a city sits among every city on CostThere for everyday spending. Each of coffee, lunch, beer and dinner is priced at its midpoint, converted to dollars at the day's rate, and divided by the site median for that item; a city's index is the geometric mean of those ratios, so a guide missing an item is compared on the items it prices. Treks and ski resorts are excluded.
_Avoid_: league table, cost of living index

**Source**:
A cited page the guide's prices were checked against.
_Avoid_: reference, citation, verification

**Sources-checked month**:
The month the sources were last checked. Public copy for a price in the catalogue says "Verified against {source}, sources checked {month}". It does not say the price is live, or that a traveller will be charged it.
_Avoid_: live, real-time, last updated

**Verified price**:
A price in the catalogue. The checker may have accepted it, or a person may have merged it after a flag. The page does not distinguish.
_Avoid_: live price, guaranteed price

**Country average**:
A typical amount for one item across that country's city guides: the mid-range where the item has bands, otherwise the single range. Treks and ski resorts are not in the average.
_Avoid_: mean price, national price

**Cheapest city**:
The city in a country with the lowest sum of the coffee, lunch, beer, and dinner midpoints. A midpoint is the middle of the mid-range where the item has bands, otherwise the middle of the single range. Treks and ski resorts are excluded. Cities on the same sum are all the cheapest.
_Avoid_: cheapest place, budget city

## Converter

**Converter**:
The two-way amount tool that sits with the guide. Local currency is the ground truth; home currency is the translation shown beside a local amount, never instead of it.
_Avoid_: calculator, FX widget, exchange form

**Home currency**:
The currency the traveller thinks in. On a place page it is the translation beside each local range, never instead of it, and never a path segment or a query string. An offer is priced in home currency alone, like the trip total.
_Avoid_: base currency, from currency, display currency

**Rate**:
A mid-market reference for converting between a home currency and a local currency, for one day. Cards, ATMs, and street exchanges will be worse. When the phone is offline, the last saved rate still converts. A build fetches the day's rate for the dollar figures and site rank it prints, and falls back to the saved fallback rate without the network.
_Avoid_: live FX, bank rate, verified rate

## Trip

**Trip**:
A document of stops and dates, sent as a link, not an account you log into. Recipients see the document in the link. Later edits are a new document to send again. A trip may have stops in any catalogue countries, and in more than one.
_Avoid_: itinerary, booking, holiday, account

**Stop**:
One stay on a trip: a catalogue place or an Other, with optional start and end dates. List order is the order the traveller set, not the order of the dates.
_Avoid_: destination, waypoint, leg

**Catalogue stop**:
A stop that names a published place, in any catalogue country, so the trip can open that place's guide.
_Avoid_: known city, destination stop

**Other**:
A stop the traveller named that is not in the catalogue. It has no guide and no page. It belongs to no country, so it may be anywhere, including a country we do not publish. A name that matches a published place in any country must be added as that place, not as Other.
_Avoid_: custom place, unknown city, free text

**Trip link**:
The shareable URL of a trip document. Trip URLs are not indexed. Place pages are.
_Avoid_: share URL, invite, booking link

**Kept trip**:
The copy this phone stored so pages in any country the trip has a catalogue stop in can show the trip without opening the link. Keeping does not update anyone else's phone.
_Avoid_: saved account, synced trip, login

**Travel day**:
A calendar day that is the end of one stop and the start of the next. Stops may share that day. They may not overlap any earlier day. On a travel day, the arriving stop is today's stop.
_Avoid_: overlap, transfer day, buffer day

**Today's stop**:
The stop the trip is in on a given calendar day, in the phone's own timezone. Before the first dated stop it is the earliest; after the last it is the last; in a gap it stays on the previous stop; with no dates it is the first stop in list order.
_Avoid_: current destination, selected city, active place

**Trip total**:
The sum, for the trip open on the trip page, of each dated catalogue stop's daily spend multiplied by its nights, shown in the home currency at the reference rate. Apart from offers, it is the one figure on CostThere shown in home currency without local currency beside it. Its breakdown gives a subtotal in local currency for each country and lists each stop. Stops without dates, without a daily spend, or that are Other are named as not counted. It is built from this phone's daily spends, whether the trip is kept or only opened from a link, so someone opening the trip link sees their own total or none. It is not sent with the trip link. It is what the traveller picked, not a target.
_Avoid_: trip budget (a target the traveller sets), estimate, cost, grand total

**Nights**:
How long a stop lasts: the count of calendar days from start to end, not including the end date. Two nights is the 19th to the 21st.
_Avoid_: duration, days, length of stay

## Surfaces

**Landing page**:
The unauthenticated home at `/`. It is not a country hub and not a trip.
_Avoid_: homepage (when you mean the hub), marketing site

**Country hub**:
The page at `/{country}`. The country answer, food and drink country averages with a dated dollar figure beside each, the country's places from cheapest to most expensive by site rank, a comparison of its ski resorts where it has any, the converter, and links to that country's places. A saved trip does not pick a place here.
_Avoid_: country page, destination home, index

**Place page**:
The indexable URL for one place, at `/{country}/{place}`, and the permanent home of its priced guide. Each range is in local currency, with the home-currency translation beside it. When the place has an answer, that answer is the lede, followed by the comparison, the brief, a short orientation, and the guide. Items, bands, and named activities are not split onto an item URL or a category URL.
_Avoid_: city URL, destination page, guide URL (the URL is the place page; the guide is the content)

**Orientation**:
A short note on every place page saying what the page is for and how to use the guide and the converter. The place name is filled in. The note follows the same pattern on every place.
_Avoid_: FAQ, help page

**Trip page**:
The trip document at `/trip`. It is not indexed. It does not replace a place page. The open catalogue stop shows that place's guide, including its bands and headings, and not its answer, comparison, or brief.
_Avoid_: itinerary page, planner

## Research

**Researcher**:
The step that gathers sources and drafts one place's answer, brief, and price guide.
_Avoid_: agent, scraper, writer

**Checker**:
The step that accepts a price when it can re-fetch the quoted line from the source, and neither a featured snippet nor an AI overview for the same item contradicts it massively. Those search results are not fetched again. A price that passes can be merged without a flag. A price that fails is flagged for a person, and the place can still be proposed.
_Avoid_: verifier

**Flagged price**:
A drafted price the checker did not accept, marked for a person to review in the pull request. If it is merged, it is a verified price.
_Avoid_: rejected price, blocked price
