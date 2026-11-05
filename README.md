# Trip Money

Phone-first PWA for converting a home currency to Colombian pesos, Japanese yen, and Peruvian soles on a Colombia, Japan, or Peru trip. Daily mid-market rates come from [Frankfurter](https://www.frankfurter.app/). Destination price guides are curated snapshots, not live menus.

Live: [https://trip-money.up.railway.app](https://trip-money.up.railway.app)

<p align="center">
  <img src="docs/screenshots/colombia.png" alt="Colombia converter with Medellín price guide" width="320" />
  <img src="docs/screenshots/peru.png" alt="Peru converter with Lima price guide" width="320" />
</p>

## What it does

- Converts both ways between GBP and COP or PEN
- Switches between Colombia, Japan, and Peru, with the default following the itinerary date
- Shows a local price guide per destination so you can judge a price without converting back to pounds first
- Works offline after the first load, using the last saved rate
- Installs to a phone home screen as a standalone app

Rates are mid-market references. Cards, ATMs and street exchanges will be worse.

<p align="center">
  <img src="docs/screenshots/colombia-guide.png" alt="Full Medellín price guide with typical ranges and sources" width="320" />
</p>

## Destinations

Colombia: Bogotá, Palomino, Cartagena, Salento, Medellín

Peru: Cusco, Salkantay Trek, Arequipa, Colca Canyon, Huacachina, Lima

## Use it on a phone

1. Open the Railway URL in Chrome.
2. Chrome menu, then **Add to Home screen**.
3. Open it once while online so it can store the latest rate.
4. After that, it still converts offline using the last saved rate.

## Dates

- Colombia is the default through 4 October 2026.
- Peru is the default from 5 October 2026.
- Destination guides follow the itinerary, with the arriving place winning on travel days.
- The Colombia / Peru switch always works if you want the other country.

## Local development

```bash
npm install
npm test
npm run dev
```

```bash
npm run build
npm start
```

`npm start` serves the production build on `$PORT` (3000 locally). That is what Railway should run.

End-to-end checks:

```bash
npx playwright install chromium
npm run test:e2e
```
