# Cartagena venues, 2026-12-04

Place: `colombia/cartagena`. Summary: [2026-12-04-cartagena.json](2026-12-04-cartagena.json). Raw dataset: `.cache/research/venues/2026-12-04-cartagena.json` (gitignored).

## Runs and cost

| Run | Actor | Input | Result | Cost |
|---|---|---|---|---|
| `ZP819a8BTcZsygbTm` | `compass/crawler-google-places` | `restaurant`, `cafe`, `restaurante Getsemaní`, `restaurante Centro Histórico` in "Cartagena, Colombia", 20 places a search, `maxReviews: 0`, `maxImages: 0` | 80 venues, 58 with a link, almost all in Getsemaní and the Walled City | about $0.32 to $0.48 |

Total Apify spend for Cartagena: about **$0.32 to $0.48** (80 places at $0.004, plus up to $0.002 each for detail pages; the Apify console has the exact charge).

## Yield

Dinner's three bands now each carry a source. Every quote printed FOUND and `place-run.mjs` verified them on 2026-12-04:

| Item | Band | Range | Source |
|---|---|---|---|
| Typical dinner | budget | COP 15,000 to 25,000 | Two Travel's food cost guide, as before |
| Typical dinner | mid-range | COP 45,000 to 65,000 | Two Travel, as before |
| Typical dinner | luxury | COP 90,000 | El Curato's own menu: crab rice with coconut |

El Curato replaces Two Travel's upscale band (60,000 to 100,000). Its site also says its dishes run from 35,000 to 240,000. Lunch was left alone: its menú del día bands already come from two guides, and no venue publishes a set-lunch price.

## Other priced pages, not used

- CA.FÉ, a brunch café: chicken sandwich 36,000, waffle 32,000, bacon and mushroom pasta 45,000.
- Restaurante Puertorriqueño: mofongo with ropa vieja 40,000, fried red snapper with rice, patacones and salad 45,000.
- Época Café prices only coffee beans and T-shirts.

## Venues with a site but no citable price

Sambal's menu page lists dishes and tasting menus without prices. Di Silvio, Casa del Túnel, Celele, Sierpe, San Nicolás, Meeza, Colibrí, Casual Bistró Local, Donde Olano, La Brioche, Mila, Casa Bohême, Carta Ajena, Doña Lola, Al Alma, Santo Toribio and Bajo la Palma show no prices on the pages Google links. Collage, El Centro and Érase un Café use Cluvi menus drawn by script. Others link only to Instagram, Facebook, Linktree or a booking page.

## Leads only (not published)

None: no menu photos were requested (`maxImages: 0`), and no reviews.

## Rating screen (added 2026-12-07)

A venue is cited only if Google rates it 4.0 or more. One with fewer than 50 ratings is cited only when an independent guide figure agrees with its price. The scores themselves stay out of the repo (Google's terms); the screen picks which venue to quote and is never a source.

El Curato (dinner luxury) passed. The other dinner bands quote Two Travel, a guide.

## Bands from several restaurants (2026-12-08, ADR 0013)

`place-run.mjs` accepted both items on 2026-12-08. The lunch item no longer has one source for both bands.

| Item | Band | Range | Points |
|---|---|---|---|
| Casual lunch | budget | COP 15,000 to 25,000 | Two Travel casual main 15,000 to 25,000; Numbeo Cartagena inexpensive meal 24,250 |
| Casual lunch | mid-range | COP 28,000 to 36,000 | Cartagena Guide set lunch 28,000 to 35,000; Ca.fé Brunch waffle to chicken sandwich 32,000 to 36,000 |
| Typical dinner | budget | COP 15,000 to 25,000 | Two Travel; Numbeo |
| Typical dinner | mid-range | COP 40,000 to 65,000 | Two Travel mid-range main 45,000 to 65,000; Puerto Rico en Cartagena mofongo to fried red snapper 40,000 to 45,000 |

The old budget lunch (COP 10,000 to 15,000) is gone from the Cartagena Guide page, which now says budget set lunches start at COP 28,000 inside the walls, so that band moved to Two Travel and Numbeo.

The luxury dinner band (El Curato, COP 90,000) was dropped: El Curato is the only venue, and one venue does not set a band.

Ca.fé Brunch and Puerto Rico en Cartagena both passed the rating screen in the earlier lookup.
