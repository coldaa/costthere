# Hiroshima venues, 2026-12-08

Place: `japan/hiroshima`. Summary: [2026-12-08-hiroshima.json](2026-12-08-hiroshima.json). Raw dataset: `.cache/research/venues/2026-12-08-hiroshima.json` (gitignored).

## How

Venues were found by web search and read from their own pages or their Gurunavi listings, with no discovery scrape. They were then screened by name in two small `compass/crawler-google-places` runs on 2026-12-08: `0vBMhTImldcCLjI9C` (20 named searches, one place each, no detail pages or images, about $0.08 for every place screened that day) and `oTnvZDboMq4dArz7s` (4 searches retried in Japanese, about $0.02).

## Rating screen

A venue is cited only if Google rates it 4.0 or more. One with fewer than 50 ratings is cited only when an independent guide figure agrees with its price. The scores stay out of the repo (Google's terms); the screen picks which venue to quote and is never a source.

## Bands (ADR 0013)

`place-run.mjs` accepted both items on 2026-12-08; every quote printed FOUND.

| Item | Band | Range | Points |
|---|---|---|---|
| Casual lunch | budget | ¥800 to ¥1,200 | Journest lunch 800 to 1,200; Numbeo Japan inexpensive meal 1,000 |
| Casual lunch | mid-range | ¥1,000 to ¥1,500 | Journest Okonomimura okonomiyaki 1,100 to 1,400; Mitchan Jizō-dōri pork and squid 1,000 and oyster 1,500 |
| Typical dinner | budget | ¥1,000 | Mitchan 1,000; Numbeo Japan 1,000 |
| Typical dinner | mid-range | ¥4,000 to ¥6,000 | Journest restaurant dinner 4,000 to 6,000; Shutendōji 11-dish course with two hours of drinks 6,000 |
## Screen outcome

- Mitchan Sohonten Jizō-dōri and Hiroshima Shutendōji: passed.
- Tokugawa Sohonten: failed (below 4.0). Its okonomiyaki at ¥770 to ¥990 was taken out.

Numbeo has no Hiroshima page, so the Japan country figure is used. Remon'ya, a Hiroshima-style okonomiyaki shop that a search returned, is in Tokyo, so it was not used.
