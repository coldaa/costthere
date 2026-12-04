---
status: accepted
---

# Partner listings load when the visitor taps for them

A place page can show Klook activities and tours through a Travelpayouts widget. Once loaded, the widget sends a Travelpayouts beacon with the page address, and Klook's iframe sets Google Analytics cookies (`_ga`, `_gid`, `_gat`) and a `kepler_id`. Under PECR those need consent, and the site has no consent banner. For the same reason, the Travelpayouts script was removed from every page on 4 December 2026.

## Considered options

- Load the widget with the page. Rejected because the cookies would be set before the visitor agreed to anything.
- Add a site-wide consent banner. Rejected because a banner on every page costs more than one partner block is worth.
- Show a plain partner link with no script. Rejected for now because the widget's photos, prices and reviews are what make the card worth tapping. This stays the fallback if Klook's listings are often blocked.

## Consequences

The page ships a ticket card and no partner script. The card's button is labelled "Show activities and tours in {place}". Before the tap, its description says that Klook may set cookies, so the tap is the visitor's consent. On tap, the Travelpayouts script is added inside the card's slot, and the slot names Klook as a booking partner. The choice is not remembered: each page and each visit asks again. If the script fails, or no iframe appears within 15 seconds, the slot says an ad blocker or a weak connection may have stopped it.

Until that tap, the page asks nothing of Travelpayouts or Klook, and an end-to-end test checks it. A place opts in with `tours.widget`, the `tpwidg.com` script address from Travelpayouts, and an optional `tours.teaser`.
