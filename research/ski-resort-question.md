# Ski resort deepening

A ski resort page already prices food, drink, a taxi and an adult day pass. This run adds what skiers search for and page one answers badly: hire, child and online pass prices, the bus from the airport or station, and sourced answers on cash, cards and ATMs. It drafts only what it adds. The run merges the draft into the current place and keeps everything else.

## Items

Draft each item that a source supports. Leave out any you cannot quote; never guess.

| id | label | what it is |
|---|---|---|
| `ski-pass-online` | Adult day pass bought online | Only when the official site states an online or advance price that differs from the window price. Context names the season and the window price saving in words, not a new number. |
| `ski-pass-child` | Child day pass | Official 2026–27 child one-day price. Context names the age band exactly as the source states it. |
| `ski-rental` | Ski or snowboard hire, one day | A rental shop or the resort's own price list naming the resort, adult skis or board with boots (and poles where stated), one day. Band only when a source supports budget and mid-range or luxury sets. |
| `airport-bus` | Bus from New Chitose Airport (Hokkaido) or from Nagano Station (Nagano resorts) | Name the start point in the label, e.g. "Bus from New Chitose Airport". One-way adult fare from the operator's own fare page where one exists. |

Every item needs `low`, `high`, `context` (more than 12 characters), and one quote with `sourceTitle`, `sourceUrl` and an exact `quotedLine` containing every amount stored on the item. Prefer the official resort, operator or shop page over a blog or aggregator. Prices are 2026–27 season prices; a page that does not say which season is a weak source, so prefer one that does.

## Facts

Facts answer questions that are not a price. Each fact is one or two plain sentences with an exact quoted line from its source. A number in the sentence must also appear in the quoted line. The checker re-fetches the line and drops the fact if it is missing.

```json
{ "topic": "cash", "text": "", "sourceTitle": "", "sourceUrl": "https://", "quotedLine": "" }
```

Topics:

- `cash`: where the ATMs are (7-Eleven, Japan Post, a named building), whether they take foreign cards, and whether lifts, restaurants and shops take cards or IC cards. Two to four facts.
- `passes`: whether buying online or in advance is cheaper than the window, and age discounts (children, seniors, any free age). One to three facts.
- `transfer`: how to book the airport or station bus and when it runs, if the fare page says so. Zero to two facts.

The page must name the resort in connection with the claim. A national "cash in Japan" article that never names the resort cannot support it.

## Quoted lines

The checker accepts a quote only when the fetched page text contains it exactly, character for character. Use `node scripts/check-quote.mjs <url> --show "<text>"` to read the text the checker sees, and `node scripts/check-quote.mjs <url> "<quote>"` to confirm a quote before you save it. Copy one unbroken span. Keep the original language, spacing and symbols (for example `￥ 7,800`). Do not translate, tidy or join lines.

## Draft file

```json
{
  "countrySlug": "japan",
  "place": {
    "slug": "", "name": "", "kind": "city", "reviewDate": "2026-11",
    "items": [],
    "sources": [{ "title": "", "url": "" }],
    "groups": [
      { "heading": "Food and drink", "items": [] },
      { "heading": "On the mountain", "items": [] },
      { "heading": "Getting around", "items": [] }
    ]
  },
  "quotes": [{ "itemId": "", "sourceTitle": "", "sourceUrl": "", "quotedLine": "" }],
  "facts": []
}
```

`items` and `quotes` hold only the new items. `sources` lists every URL used by a new item. `groups` must list every item id on the merged page: the current ids from `data/catalogue/places/japan/<slug>.json` plus the new ones. Food and drink: coffee, lunch, beer, water, dinner. On the mountain: the pass, online pass, child pass and hire. Getting around: taxi, transit and the bus. Do not draft `answer` or `brief`.
