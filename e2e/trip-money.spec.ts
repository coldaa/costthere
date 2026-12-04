import { expect, test, type Browser, type Page } from '@playwright/test'
import { addDays, formatDayName } from '../src/features/trip/trip'
import { todayOnThisPhone } from '../src/features/trip/today'

const RATES = [
  { date: '2026-10-27', base: 'USD', quote: 'AUD', rate: 1.4241 },
  { date: '2026-10-27', base: 'USD', quote: 'CAD', rate: 1.401 },
  { date: '2026-10-27', base: 'USD', quote: 'COP', rate: 3154.42 },
  { date: '2026-10-27', base: 'USD', quote: 'EUR', rate: 0.89247 },
  { date: '2026-10-27', base: 'USD', quote: 'GBP', rate: 0.74813 },
  { date: '2026-10-27', base: 'USD', quote: 'JPY', rate: 157.57 },
  { date: '2026-10-27', base: 'USD', quote: 'PEN', rate: 3.4453 },
  { date: '2026-10-27', base: 'USD', quote: 'VND', rate: 25806 },
]

test.beforeEach(async ({ page }) => {
  await stubRates(page)
})

// Pages request nothing from other hosts, so a third-party script added to a page fails these checks.
function unexpectedHosts(urls: string[]) {
  return urls.filter((url) => !url.startsWith('http://127.0.0.1:4174'))
}

async function stubRates(page: Page) {
  await page.route('https://api.frankfurter.dev/**', async (route) => {
    await route.fulfill({ json: RATES })
  })
}

async function openPlace(browser: Browser, locale: string, path: string, homeCurrency?: string) {
  const context = await browser.newContext({ locale, viewport: { width: 412, height: 915 } })
  if (homeCurrency) {
    await context.addInitScript((currency) => {
      localStorage.setItem('trip-money-home-currency', currency)
    }, homeCurrency)
  }
  const page = await context.newPage()
  await stubRates(page)
  await page.goto(path)
  return { context, page }
}

const LAST_SAVED_RATES = [
  { date: '2026-10-01', base: 'USD', quote: 'AUD', rate: 1.5 },
  { date: '2026-10-01', base: 'USD', quote: 'CAD', rate: 1.2 },
  { date: '2026-10-01', base: 'USD', quote: 'COP', rate: 4000 },
  { date: '2026-10-01', base: 'USD', quote: 'EUR', rate: 0.8 },
  { date: '2026-10-01', base: 'USD', quote: 'GBP', rate: 0.5 },
  { date: '2026-10-01', base: 'USD', quote: 'JPY', rate: 150 },
  { date: '2026-10-01', base: 'USD', quote: 'PEN', rate: 4 },
  { date: '2026-10-01', base: 'USD', quote: 'VND', rate: 25000 },
]

type PlaceTranslation = {
  path: string
  url: RegExp
  guide: string
  localLabel: string
  ranges: readonly (readonly [string, string, string])[]
  currencyChange: readonly { label: string; local: string; dollars: string; pounds: string }[]
  lastSaved: {
    label: string
    local: string
    pounds: string
    bundledPounds: string
    typedLocal: string
    typedPounds: string
    laterLocal: string
    laterPounds: string
  }
}

const bogotaTranslation: PlaceTranslation = {
  path: '/colombia/bogota',
  url: /\/colombia\/bogota$/,
  guide: 'Bogotá price guide',
  localLabel: 'Colombian peso (COP)',
  ranges: [
    ['Coffee', 'COP 1,000 to 2,000', '£0.24 to £0.47'],
    ['Coffee', 'COP 7,000 to 18,000', '£1.66 to £4.27'],
    ['Casual lunch', 'COP 12,000 to 22,000', '£2.85 to £5.22'],
    ['Local beer', 'COP 3,000 to 5,000', '£0.71 to £1.19'],
    ['Local beer', 'COP 8,000 to 15,000', '£1.90 to £3.56'],
    ['Bottled water', 'COP 2,000 to 4,000', '£0.47 to £0.95'],
    ['Short taxi / app ride', 'COP 15,000 to 35,000', '£3.56 to £8.30'],
    ['TransMilenio / SITP', 'COP 3,500 to 3,600', '£0.83 to £0.85'],
    ['Typical dinner', 'COP 30,000 to 80,000', '£7.12 to £18.97'],
    ['Typical dinner', 'COP 400,000 to 800,000', '£94.87 to £189.74'],
  ],
  currencyChange: [
    {
      label: 'Casual lunch',
      local: 'COP 12,000 to 22,000',
      dollars: 'US$3.80 to US$6.97',
      pounds: '£2.85 to £5.22',
    },
  ],
  lastSaved: {
    label: 'Casual lunch',
    local: 'COP 12,000 to 22,000',
    pounds: '£1.50 to £2.75',
    bundledPounds: '£2.85 to £5.22',
    typedLocal: '12000',
    typedPounds: '1.50',
    laterLocal: '22000',
    laterPounds: '2.75',
  },
}

const cartagenaTranslation: PlaceTranslation = {
  path: '/colombia/cartagena',
  url: /\/colombia\/cartagena$/,
  guide: 'Cartagena price guide',
  localLabel: 'Colombian peso (COP)',
  ranges: [
    ['Coffee', 'COP 3,000 to 6,000', '£0.71 to £1.42'],
    ['Coffee', 'COP 8,000 to 15,000', '£1.90 to £3.56'],
    ['Casual lunch', 'COP 10,000 to 15,000', '£2.37 to £3.56'],
    ['Casual lunch', 'COP 28,000 to 35,000', '£6.64 to £8.30'],
    ['Local beer', 'COP 3,500 to 6,000', '£0.83 to £1.42'],
    ['Local beer', 'COP 10,000 to 18,000', '£2.37 to £4.27'],
    ['Bottled water', 'COP 3,495 to 5,100', '£0.83 to £1.21'],
    ['Bottled water', 'COP 6,000 to 9,421', '£1.42 to £2.23'],
    ['Short taxi', 'COP 12,250 to 18,300', '£2.91 to £4.34'],
    ['City bus', 'COP 3,900 to 4,000', '£0.92 to £0.95'],
    ['Typical dinner', 'COP 15,000 to 25,000', '£3.56 to £5.93'],
    ['Typical dinner', 'COP 45,000 to 65,000', '£10.67 to £15.42'],
    ['Typical dinner', 'COP 60,000 to 100,000', '£14.23 to £23.72'],
  ],
  currencyChange: [
    {
      label: 'Casual lunch',
      local: 'COP 10,000 to 15,000',
      dollars: 'US$3.17 to US$4.76',
      pounds: '£2.37 to £3.56',
    },
    {
      label: 'Coffee',
      local: 'COP 8,000 to 15,000',
      dollars: 'US$2.54 to US$4.76',
      pounds: '£1.90 to £3.56',
    },
  ],
  lastSaved: {
    label: 'Casual lunch',
    local: 'COP 10,000 to 15,000',
    pounds: '£1.25 to £1.88',
    bundledPounds: '£2.37 to £3.56',
    typedLocal: '10000',
    typedPounds: '1.25',
    laterLocal: '15000',
    laterPounds: '1.88',
  },
}

const salkantayTranslation: PlaceTranslation = {
  path: '/peru/salkantay',
  url: /\/peru\/salkantay$/,
  guide: 'Salkantay Trek price guide',
  localLabel: 'Peruvian sol (PEN)',
  ranges: [
    ['Organised trek', 'S/ 692.00 to 1,038.00', '£150.26 to £225.40'],
    ['Organised trek', 'S/ 2,007.00 to 2,249.00', '£435.81 to £488.36'],
    ['Organised trek', 'S/ 2,405.00 to 3,979.00', '£522.23 to £864.02'],
    ['Trail or Aguas Calientes meal', 'S/ 10.00 to 15.00', '£2.17 to £3.26'],
    ['Trail or Aguas Calientes meal', 'S/ 25.00 to 55.00', '£5.43 to £11.94'],
    ['Trail or Aguas Calientes meal', 'S/ 120.00 to 220.00', '£26.06 to £47.77'],
    ['Bottled water on trail', 'S/ 6.00 to 10.00', '£1.30 to £2.17'],
    ['Kiwicha bar', 'S/ 1.00', '£0.22'],
    ['Ride to the trailhead', 'S/ 16.00 to 20.00', '£3.47 to £4.34'],
    ['Ride to the trailhead', 'S/ 200.00 to 400.00', '£43.43 to £86.86'],
    ['Tips for the crew', 'S/ 170.00 to 265.00', '£36.91 to £57.54'],
    ['Horse for a tough section', 'S/ 80.00 to 100.00', '£17.37 to £21.71'],
    ['Machu Picchu entrance', 'S/ 152.00 to 163.00', '£33.01 to £35.39'],
    ['Salkantay community ticket', 'S/ 20.00', '£4.34'],
  ],
  currencyChange: [
    {
      label: 'Trail or Aguas Calientes meal',
      local: 'S/ 10.00 to 15.00',
      dollars: 'US$2.90 to US$4.35',
      pounds: '£2.17 to £3.26',
    },
    {
      label: 'Horse for a tough section',
      local: 'S/ 80.00 to 100.00',
      dollars: 'US$23.22 to US$29.03',
      pounds: '£17.37 to £21.71',
    },
  ],
  lastSaved: {
    label: 'Bottled water on trail',
    local: 'S/ 6.00 to 10.00',
    pounds: '£0.75 to £1.25',
    bundledPounds: '£1.30 to £2.17',
    typedLocal: '6',
    typedPounds: '0.75',
    laterLocal: '10',
    laterPounds: '1.25',
  },
}

async function expectSavedHomeRanges(page: Page, place: PlaceTranslation) {
  await page.addInitScript(() => {
    localStorage.setItem('trip-money-home-currency', 'GBP')
  })
  await page.goto(place.path)
  await expect(page).toHaveURL(place.url)
  const guide = page.getByRole('region', { name: place.guide })
  for (const [label, local, home] of place.ranges) {
    const item = guide.getByRole('listitem').filter({ hasText: label })
    await expect(item.getByText(local, { exact: true })).toBeVisible()
    await expect(item.getByText(home, { exact: true })).toBeVisible()
  }
}

async function expectHomeCurrencyChange(page: Page, place: PlaceTranslation) {
  await page.goto(place.path)
  const guide = page.getByRole('region', { name: place.guide })
  const rows = place.currencyChange.map((line) => ({
    line,
    item: guide.getByRole('listitem').filter({ hasText: line.label }),
  }))
  for (const { line, item } of rows) {
    await expect(item.getByText(line.local, { exact: true })).toBeVisible()
    await expect(item.getByText(line.dollars, { exact: true })).toBeVisible()
  }

  await page.getByLabel('Home currency').selectOption('GBP')

  await expect(page).toHaveURL(place.url)
  for (const { line, item } of rows) {
    await expect(item.getByText(line.local, { exact: true })).toBeVisible()
    await expect(item.getByText(line.pounds, { exact: true })).toBeVisible()
    await expect(item.getByText(line.dollars)).toHaveCount(0)
  }
}

async function expectLastSavedRate(page: Page, place: PlaceTranslation) {
  await page.route('https://api.frankfurter.dev/**', async (route) => {
    await route.fulfill({ json: LAST_SAVED_RATES })
  })
  await page.addInitScript(() => {
    localStorage.setItem('trip-money-home-currency', 'GBP')
  })

  await page.goto(place.path)
  const line = place.lastSaved
  const item = page.getByRole('region', { name: place.guide }).getByRole('listitem').filter({ hasText: line.label })
  await expect(item.getByText(line.pounds, { exact: true })).toBeVisible()
  await page.getByLabel(place.localLabel).fill(line.typedLocal)
  await expect(page.getByLabel('Pound sterling (GBP)')).toHaveValue(line.typedPounds)

  await page.route('https://api.frankfurter.dev/**', (route) => route.abort())
  await page.reload()

  await expect(item.getByText(line.local, { exact: true })).toBeVisible()
  await expect(item.getByText(line.pounds, { exact: true })).toBeVisible()
  await expect(item.getByText(line.bundledPounds)).toHaveCount(0)
  await page.getByLabel(place.localLabel).fill(line.laterLocal)
  await expect(page.getByLabel('Pound sterling (GBP)')).toHaveValue(line.laterPounds)
}

test('home explains the guides and names dollars until a currency is saved', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await page.goto('/')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'Know what things cost before you get there.' })).toBeVisible()
  await page.getByRole('button', { name: 'Pick a country to get started' }).click()
  await expect(page.getByRole('option', { name: 'Colombia' })).toHaveAttribute('href', '/colombia')
  await expect(page.getByRole('option', { name: 'Japan' })).toHaveAttribute('href', '/japan')
  await expect(page.getByRole('option', { name: 'Peru' })).toHaveAttribute('href', '/peru')
  await expect(page.getByRole('option', { name: /France/ })).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByText('into dollars')).toBeVisible()
  await expect(page.getByText('COP 113,250 to 169,300')).toBeVisible()
  expect(unexpectedHosts(requests)).toEqual([])
})

test('a price cloud slides to the saved home currency on hover', async ({ browser }) => {
  const context = await browser.newContext({
    locale: 'en-US',
    viewport: { width: 1280, height: 900 },
    hasTouch: false,
  })
  await context.addInitScript(() => {
    localStorage.setItem('trip-money-home-currency', 'GBP')
  })
  const page = await context.newPage()
  await page.goto('/')
  const paris = page.locator('.price-cloud--coffee-paris')
  const local = paris.locator('.price-cloud-local')
  const home = paris.locator('.price-cloud-home')
  await expect(local).toHaveText('€4')
  await expect(home).toHaveText('= £3.35')
  await expect(home).toHaveCSS('opacity', '0')
  await paris.hover({ force: true })
  await expect(home).toHaveCSS('opacity', '1')
  const homeColor = await home.evaluate((element) => getComputedStyle(element).color)
  const localColor = await local.evaluate((element) => getComputedStyle(element).color)
  const channels = homeColor.match(/\d+/g)?.map(Number) ?? []
  expect(homeColor).not.toBe(localColor)
  expect(channels[1]).toBeGreaterThan(channels[0] ?? 0)
  await page.mouse.move(0, 0)
  await expect(local).toHaveCSS('opacity', '1')
  await expect(home).toHaveCSS('opacity', '0')
  await context.close()
})

test('one price cloud shows the home currency when the pointer cannot hover', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('trip-money-home-currency', 'GBP')
  })
  await page.goto('/')
  const swapped = page.locator('.price-cloud--swap')
  await expect(swapped).toHaveCount(1, { timeout: 6000 })
  await expect(swapped.locator('.price-cloud-home')).toHaveText(/^= £/)
  await expect(swapped).toHaveCount(0, { timeout: 4000 })
})

test('home uses a saved home currency without another lookup', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('trip-money-home-currency', 'GBP')
  })
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await page.goto('/')
  await expect(page.getByText('into pounds')).toBeVisible()
  await expect(page.getByText('want pounds')).toBeVisible()
  expect(unexpectedHosts(requests)).toEqual([])
})

test('home city menu opens a city page', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('COP 113,250 to 169,300')).toBeVisible()
  await page.getByRole('button', { name: 'Cartagena' }).click()
  await page.getByRole('option', { name: 'Lima' }).click()
  await expect(page).toHaveURL(/\/peru\/lima$/)
  await expect(page.getByRole('heading', { name: 'Prices in Lima' })).toBeVisible()
})

test('the menu opens the privacy page, which sets no cookies and loads nothing from other hosts', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await page.goto('/')
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('link', { name: 'Privacy and cookies' }).click()
  await expect(page).toHaveURL(/\/privacy$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy and cookies' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Read Klook’s privacy policy' })).toHaveAttribute(
    'href',
    'https://www.klook.com/en-GB/policy/',
  )
  await expect(page.getByRole('table', { name: 'Cookies set by Klook’s frame' })).toBeVisible()

  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('link', { name: 'My Trips' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('link', { name: 'My Trips' })).toBeHidden()

  expect(unexpectedHosts(requests)).toEqual([])
  expect(await page.context().cookies()).toEqual([])
})

test('an unknown path is a 404', async ({ page }) => {
  const response = await page.goto('/france')
  expect(response?.status()).toBe(404)
  await expect(page).toHaveURL(/\/france$/)
  await expect(page.getByRole('heading', { name: "This page isn't here." })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to the start' })).toHaveAttribute('href', '/')
  await expect(page.getByRole('heading', { name: 'Know what things cost before you get there.' })).toHaveCount(0)
})

test('opens Colombia and converts ten dollars', async ({ page }) => {
  await page.goto('/colombia')
  await expect(page).toHaveURL(/\/colombia$/)
  await expect(page.getByRole('heading', { name: 'Prices in Colombia', exact: true })).toBeVisible()
  await expect(page.getByLabel('Home currency')).toHaveValue('USD')
  await expect(page.getByLabel('Colombian peso (COP)')).toHaveValue('31,544')
  await expect(page.getByText('Colombia uses the Colombian peso (COP).')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Currency converter' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Select a city' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Food and drink prices in Colombia' })).toBeVisible()
  await expect(page.getByText('COP 10,600', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Coffee' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Cheapest to most expensive places in Colombia' })).toBeVisible()
  await expect(page.getByText('Dates still point')).toHaveCount(0)
  await expect(page.getByText(/Rate from 27 Oct\.?$/)).toBeVisible()
  await page.getByRole('navigation', { name: 'City price guides' }).getByRole('link', { name: 'Palomino' }).click()
  await expect(page).toHaveURL(/\/colombia\/palomino$/)
  await expect(page.getByRole('heading', { name: 'Prices in Palomino' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Prices in Palomino' })).toBeVisible()
  await page.getByLabel('Colombian peso (COP)').fill('20000')
  await expect(page.getByLabel('US dollars (USD)')).toHaveValue('6.34')
})

test('keeps the peso amount when the home currency changes', async ({ page }) => {
  await page.goto('/colombia')
  await expect(page.getByLabel('Colombian peso (COP)')).toHaveValue('31,544')
  await page.getByLabel('Home currency').selectOption('GBP')
  await expect(page.getByLabel('Colombian peso (COP)')).toHaveValue('31,544')
  await expect(page.getByLabel('Pound sterling (GBP)')).toHaveValue('7.48')
  await page.reload()
  await expect(page.getByLabel('Home currency')).toHaveValue('GBP')
  await expect(page.getByLabel('Colombian peso (COP)')).toHaveValue('42,164')
})

test('home still reaches Peru and Colombia', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Pick a country to get started' }).click()
  await page.getByRole('option', { name: 'Peru' }).click()
  await expect(page).toHaveURL(/\/peru$/)
  await expect(page.getByLabel('Peruvian sol (PEN)')).toHaveValue('34.45')
  await page.getByRole('link', { name: 'CostThere' }).click()
  await page.getByRole('button', { name: 'Pick a country to get started' }).click()
  await page.getByRole('option', { name: 'Colombia' }).click()
  await expect(page).toHaveURL(/\/colombia$/)
})

test('a saved trip is reachable from home and Colombia', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'trip-money.colombia-trip.v1',
      JSON.stringify({
        v: 1,
        stops: [{ kind: 'catalogue', slug: 'bogota', start: '2026-11-01', end: '2026-11-04' }],
      }),
    )
  })

  await page.goto('/')
  const homeCard = page.getByRole('link', { name: 'View your trip' })
  await expect(homeCard).toBeVisible()
  await expect(homeCard).toContainText('1 Nov 2026 to 4 Nov 2026')
  await expect(homeCard).toContainText('Bogotá')
  await expect(homeCard).toHaveAttribute('href', '/trip?stops=bogota.2026-11-01.2026-11-04')
  await homeCard.click()
  await expect(page).toHaveURL(/\/trip\?stops=bogota\.2026-11-01\.2026-11-04$/)

  await page.goto('/colombia')
  const hubCard = page.getByRole('link', { name: 'View your trip' })
  await expect(hubCard).toHaveAttribute('href', '/trip?stops=bogota.2026-11-01.2026-11-04')
  await expect(hubCard).toContainText('Bogotá')
  await expect(page.getByRole('navigation', { name: 'Country' })).toHaveCount(0)
})

test('Bogotá shows the price guide before the converter and the trip callout', async ({ page }) => {
  await page.goto('/colombia/bogota')
  const picker = page.getByRole('button', { name: /Prices in/ })
  const guide = page.getByRole('region', { name: 'Bogotá price guide' })
  const converter = page.getByRole('region', { name: 'Currency converter' })
  const callout = page.getByRole('button', { name: 'Plan a trip' })
  const sources = page.getByRole('region', { name: 'Sources' })
  await expect(picker).toBeVisible()
  await expect(guide).toBeVisible()
  await expect(converter).toBeVisible()
  await expect(callout).toBeVisible()
  await expect(sources).toBeVisible()
  await expect(converter.getByText(/Rate from/)).toBeVisible()
  await expect(converter.getByText(/Cards, ATMs/)).toBeVisible()

  const pickerTop = await picker.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  const guideTop = await guide.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  const converterTop = await converter.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  const calloutTop = await callout.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  const sourcesTop = await sources.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  expect(pickerTop).toBeLessThan(guideTop)
  expect(guideTop).toBeLessThan(converterTop)
  expect(converterTop).toBeLessThan(calloutTop)
  expect(calloutTop).toBeLessThan(sourcesTop)
})

test('Salkantay Trek shows the price guide before the converter', async ({ page }) => {
  await page.goto('/peru/salkantay')
  const guide = page.getByRole('region', { name: 'Salkantay Trek price guide' })
  const converter = page.getByLabel('Peruvian sol (PEN)')
  await expect(guide.getByText('S/ 10.00 to 15.00', { exact: true })).toBeVisible()
  await expect(guide.getByText('S/ 80.00 to 100.00', { exact: true })).toBeVisible()
  await expect(converter).toBeVisible()

  const guideTop = await guide.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  const converterTop = await converter.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  expect(guideTop).toBeLessThan(converterTop)
  await expect(page.getByText(/budgeting/i)).toHaveCount(0)
})

// The stub stands in for the Travelpayouts script: it puts an iframe beside itself, as the real one does.
const KLOOK_HOSTS = /^https:\/\/([a-z0-9-]+\.)?(tpwidg\.com|klook\.com|tpo\.gg)\//

test('Cusco asks nothing of Klook until the tours ticket is tapped', async ({ page }) => {
  const partnerRequests: string[] = []
  page.on('request', (request) => {
    if (KLOOK_HOSTS.test(request.url())) partnerRequests.push(request.url())
  })
  await page.route('https://tpwidg.com/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: "document.currentScript.after(Object.assign(document.createElement('iframe'), { title: 'Klook listings' }))",
    }),
  )
  await page.goto('/peru/cusco')
  await page.waitForLoadState('networkidle')
  const ticket = page.getByRole('button', { name: 'Show activities and tours in Cusco' })
  await expect(ticket).toHaveAccessibleDescription(/Klook may set cookies\.$/)
  expect(partnerRequests).toEqual([])

  await ticket.click()
  const listings = page.getByRole('region', { name: 'Activities and tours from Klook' })
  await expect(listings.locator('iframe[title="Klook listings"]')).toHaveCount(1)
  await expect(listings).toBeFocused()
  await expect(listings.getByRole('status')).toHaveCount(0)
  expect(partnerRequests).toEqual([expect.stringMatching(/^https:\/\/tpwidg\.com\/content\?.*city_id=96624/)])
})

test('Cusco says so when the Klook listings are blocked', async ({ page }) => {
  await page.route('https://tpwidg.com/**', (route) => route.abort('blockedbyclient'))
  await page.goto('/peru/cusco')
  await page.getByRole('button', { name: 'Show activities and tours in Cusco' }).click()
  await expect(page.getByRole('region', { name: 'Activities and tours from Klook' }).getByRole('status')).toHaveText(
    'Klook’s listings did not load. An ad blocker or a weak connection can stop them.',
  )
})

test('a kept trip that omits Cartagena can add it after the guide', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'trip-money.colombia-trip.v1',
      JSON.stringify({
        v: 1,
        stops: [{ kind: 'catalogue', slug: 'bogota', start: '2026-11-01', end: '2026-11-04' }],
      }),
    )
  })

  await page.goto('/colombia/cartagena')
  const guide = page.getByRole('region', { name: 'Cartagena price guide' })
  const callout = page.getByRole('button', { name: 'Trip: 1 Nov 2026 to 4 Nov 2026' })
  await expect(callout).toContainText('Add Cartagena to your trip')
  const guideTop = await guide.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  const calloutTop = await callout.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  expect(guideTop).toBeLessThan(calloutTop)

  await callout.click()
  const dialog = page.getByRole('dialog', { name: 'Your trip' })
  await expect(dialog.getByText('Cartagena', { exact: true })).toBeVisible()
  await expect(dialog.getByText('Bogotá', { exact: true })).toBeVisible()
})

test('a kept trip that includes Cartagena can be edited after the guide', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'trip-money.colombia-trip.v1',
      JSON.stringify({
        v: 1,
        stops: [{ kind: 'catalogue', slug: 'cartagena', start: '2026-11-01', end: '2026-11-04' }],
      }),
    )
  })

  await page.goto('/colombia/cartagena')
  const guide = page.getByRole('region', { name: 'Cartagena price guide' })
  const callout = page.getByRole('button', { name: 'Trip: 1 Nov 2026 to 4 Nov 2026' })
  await expect(callout).toContainText('Edit cities and nights, then send it to the people going with you.')
  const guideTop = await guide.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  const calloutTop = await callout.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  expect(guideTop).toBeLessThan(calloutTop)

  await callout.click()
  const dialog = page.getByRole('dialog', { name: 'Your trip' })
  await expect(dialog.getByText('Cartagena', { exact: true })).toBeVisible()
})

test('a further place still shows its full guide', async ({ page }) => {
  await page.goto('/colombia/bogota')
  await expect(page.getByRole('region', { name: 'Bogotá price guide' }).getByText('COP 12,000 to 22,000', { exact: true })).toBeVisible()

  await page.goto('/colombia/palomino')
  const guide = page.getByRole('region', { name: 'Palomino price guide' })
  await expect(guide.getByText('Coffee', { exact: true })).toBeVisible()
  await expect(guide.getByText('COP 8,000 to 15,000', { exact: true })).toBeVisible()
  await expect(guide.getByText('Casual lunch', { exact: true })).toBeVisible()
  await expect(guide.getByText('COP 14,000 to 30,000', { exact: true })).toBeVisible()
  await expect(guide.getByText('Mototaxi in town', { exact: true })).toBeVisible()
  await expect(guide.getByText('Shared taxi to Santa Marta', { exact: true })).toBeVisible()
  await expect(guide.getByText('Typical dinner', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Sources' }).getByText(
      'Each price names the page it was quoted from and the date that quote was last re-fetched',
    ),
  ).toBeVisible()
  await expect(guide.getByText(/^Verified against .+, \d{1,2} [A-Z][a-z]{2} 2026$/).first()).toBeVisible()
})

test('with no kept trip, Bogotá offers keeping and sending these guides', async ({ page }) => {
  await page.goto('/colombia/bogota')
  const callout = page.getByRole('button', { name: 'Plan a trip' })
  await expect(callout).toContainText('Keep these guides on this phone and send them to the people going with you.')
  await expect(callout).not.toContainText(/budgeting/i)
})

test('with no kept trip, a trek and a Peru city offer to start a trip with them after the converter', async ({
  page,
}) => {
  const places = [
    ['/peru/salkantay', 'Salkantay Trek price guide'],
    ['/peru/lima', 'Lima price guide'],
  ] as const

  for (const [path, guideName] of places) {
    await page.goto(path)
    const guide = page.getByRole('region', { name: guideName })
    const converter = page.getByLabel('Peruvian sol (PEN)')
    const callout = page.getByRole('button', { name: 'Plan a trip' })
    await expect(guide).toBeVisible()
    await expect(converter).toBeVisible()
    await expect(callout).toContainText(
      'Keep these guides on this phone and send them to the people going with you.',
    )
    await expect(callout).not.toContainText(/budgeting/i)

    const guideTop = await guide.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
    const converterTop = await converter.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
    const calloutTop = await callout.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
    expect(guideTop).toBeLessThan(converterTop)
    expect(converterTop).toBeLessThan(calloutTop)

    await callout.click()
    await expect(page).toHaveURL(new RegExp(`/trip/new\\?start=${path.split('/').at(-1)}$`))
    await page.getByRole('button', { name: 'Plan my trip' }).click()
    const name = guideName.replace(' price guide', '')
    const stops = page.getByRole('list', { name: "Stops, in the order you'll visit" })
    const row = stops.getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) })
    await expect(row).toHaveCount(1)
    await expect(row.getByText('Peru', { exact: true })).toBeVisible()
  }
})

test('a kept Colombia trip on a Peru trek offers adding the trek', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'trip-money.colombia-trip.v1',
      JSON.stringify({
        v: 1,
        stops: [{ kind: 'catalogue', slug: 'bogota', start: '2026-11-01', end: '2026-11-04' }],
      }),
    )
  })

  await page.goto('/peru/salkantay')
  const guide = page.getByRole('region', { name: 'Salkantay Trek price guide' })
  const callout = page.getByRole('button', { name: 'Trip: 1 Nov 2026 to 4 Nov 2026' })
  await expect(callout).toContainText('Add Salkantay Trek to your trip')
  const guideTop = await guide.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  const calloutTop = await callout.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  expect(guideTop).toBeLessThan(calloutTop)

  await callout.click()
  const dialog = page.getByRole('dialog', { name: 'Your trip' })
  await expect(dialog.getByText('Bogotá', { exact: true })).toBeVisible()
  await expect(dialog.getByText('Salkantay Trek', { exact: true })).toBeVisible()
})

test('a saved home currency sits beside both ends of each Bogotá range', async ({ page }) => {
  await expectSavedHomeRanges(page, bogotaTranslation)
})

test('a wide screen widens the place page and the trip, and leaves the country hub narrow', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await context.newPage()
  await stubRates(page)

  await page.goto('/colombia/cartagena')
  const place = await page.locator('main').boundingBox()
  expect(place?.width).toBeCloseTo(960, 0)
  expect(place?.x).toBeCloseTo((1280 - (place?.width ?? 0)) / 2, 0)

  await page.goto('/colombia')
  const hub = await page.locator('main').boundingBox()
  expect(hub?.width).toBeCloseTo(448, 0)

  await page.goto('/trip?stops=cartagena')
  const trip = await page.locator('main').boundingBox()
  expect(trip?.width).toBeCloseTo(960, 0)

  await page.setViewportSize({ width: 800, height: 900 })
  await page.goto('/colombia/cartagena')
  const phone = await page.locator('main').boundingBox()
  expect(phone?.width).toBeCloseTo(448, 0)

  await context.close()
})

test('a saved home currency sits beside both ends of a Cartagena band and a single range', async ({ page }) => {
  await expectSavedHomeRanges(page, cartagenaTranslation)
})

test('changing home currency on Cartagena updates a band and a range and leaves the local amount', async ({ page }) => {
  await expectHomeCurrencyChange(page, cartagenaTranslation)
})

test('Cartagena keeps a band translation from the last saved rate when the rate service is offline', async ({ page }) => {
  await expectLastSavedRate(page, cartagenaTranslation)
})

test('changing home currency updates the translation and leaves the local range', async ({ page }) => {
  await expectHomeCurrencyChange(page, bogotaTranslation)
})

test('an offline place page keeps the translation from the last saved rate', async ({ page }) => {
  await expectLastSavedRate(page, bogotaTranslation)
})

test('a place page translates from the bundled rate when the rate list is empty', async ({ page }) => {
  await page.route('https://api.frankfurter.dev/**', async (route) => {
    await route.fulfill({ json: [] })
  })

  await page.goto('/colombia/bogota')
  await expect(page.getByText(/Saved snapshot · Rate from 27 Oct\.?/)).toBeVisible()
  await expect(page.getByText('No exchange rate yet')).toHaveCount(0)

  const guide = page.getByRole('region', { name: 'Bogotá price guide' })
  const lunch = guide.getByRole('listitem').filter({ hasText: 'Casual lunch' })
  await expect(lunch.getByText('COP 12,000 to 22,000', { exact: true })).toBeVisible()
  await expect(lunch.getByText('US$3.80 to US$6.97', { exact: true })).toBeVisible()
  await expect(guide.getByText('COP 30,000 to 80,000', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Colombian peso (COP)')).toHaveValue('31,544')
})

test('with no saved home currency the translation follows the language, and an unrecognised language uses dollars', async ({
  browser,
}) => {
  const cases = [
    ['en-US', 'US$3.80 to US$6.97'],
    ['en-GB', '£2.85 to £5.22'],
    ['fr-FR', '€3.40 to €6.22'],
    ['en-CA', 'CA$5.33 to CA$9.77'],
    ['en-AU', 'A$5.42 to A$9.93'],
    ['ja-JP', 'US$3.80 to US$6.97'],
  ] as const

  for (const [locale, home] of cases) {
    const { context, page } = await openPlace(browser, locale, '/colombia/bogota')
    try {
      const lunch = page
        .getByRole('region', { name: 'Bogotá price guide' })
        .getByRole('listitem')
        .filter({ hasText: 'Casual lunch' })
      await expect(lunch.getByText('COP 12,000 to 22,000', { exact: true }), locale).toBeVisible()
      await expect(lunch.getByText(home, { exact: true }), locale).toBeVisible()
    } finally {
      await context.close()
    }
  }
})

test('a saved home currency wins over the language default', async ({ browser }) => {
  const { context, page } = await openPlace(browser, 'en-GB', '/colombia/bogota', 'EUR')
  try {
    const lunch = page
      .getByRole('region', { name: 'Bogotá price guide' })
      .getByRole('listitem')
      .filter({ hasText: 'Casual lunch' })
    await expect(lunch.getByText('COP 12,000 to 22,000', { exact: true })).toBeVisible()
    await expect(lunch.getByText('€3.40 to €6.22', { exact: true })).toBeVisible()
    await expect(lunch.getByText('£2.85 to £5.22')).toHaveCount(0)
    await expect(page).toHaveURL(/\/colombia\/bogota$/)
  } finally {
    await context.close()
  }
})

test('a saved home currency sits beside both ends of each Salkantay range', async ({ page }) => {
  await expectSavedHomeRanges(page, salkantayTranslation)
})

test('changing home currency on a trek updates the translation and leaves the local range', async ({ page }) => {
  await expectHomeCurrencyChange(page, salkantayTranslation)
})

test('Salkantay keeps the translation from the last saved rate when the rate service is offline', async ({ page }) => {
  await expectLastSavedRate(page, salkantayTranslation)
})

test('Salkantay translates from the bundled rate when the rate list is empty', async ({ page }) => {
  await page.route('https://api.frankfurter.dev/**', async (route) => {
    await route.fulfill({ json: [] })
  })

  await page.goto('/peru/salkantay')
  await expect(page.getByText(/Saved snapshot · Rate from 27 Oct\.?/)).toBeVisible()
  await expect(page.getByText('No exchange rate yet')).toHaveCount(0)
  const guide = page.getByRole('region', { name: 'Salkantay Trek price guide' })
  const meal = guide.getByRole('listitem').filter({ hasText: 'Trail or Aguas Calientes meal' })
  await expect(meal.getByText('S/ 10.00 to 15.00', { exact: true })).toBeVisible()
  await expect(meal.getByText('US$2.90 to US$4.35', { exact: true })).toBeVisible()
  await expect(guide.getByText('S/ 80.00 to 100.00', { exact: true })).toBeVisible()
  await expect(guide.getByText('US$23.22 to US$29.03', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Peruvian sol (PEN)')).toHaveValue('34.45')
})

test('the published place page and the sitemap stay free of a home currency', async ({ request }) => {
  const bogota = await request.get('/colombia/bogota')
  expect(bogota.url()).toMatch(/\/colombia\/bogota$/)
  const bogotaHtml = await bogota.text()
  expect(bogotaHtml).toContain('COP 12,000 to 22,000')
  expect(bogotaHtml).not.toContain('US$3.80')
  expect(bogotaHtml).not.toContain('£2.85')
  expect(bogotaHtml).not.toContain('?currency')

  const trek = await request.get('/peru/salkantay')
  expect(trek.url()).toMatch(/\/peru\/salkantay$/)
  const trekHtml = await trek.text()
  expect(trekHtml).toContain('S/ 10.00 to 15.00')
  expect(trekHtml).toContain('S/ 80.00 to 100.00')
  expect(trekHtml).not.toContain('US$2.90')
  expect(trekHtml).not.toContain('£2.17')
  expect(trekHtml).not.toContain('?currency')

  const sitemap = await request.get('/sitemap.xml')
  expect(sitemap.ok()).toBeTruthy()
  const xml = await sitemap.text()
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
  expect(locs).toContain('https://costthere.com/colombia/bogota')
  expect(locs).toContain('https://costthere.com/peru/salkantay')
  expect(locs.some((loc) => loc.includes('?'))).toBe(false)
  expect(locs.some((loc) => loc.toLowerCase().includes('gbp'))).toBe(false)
  expect(locs.some((loc) => /\/(usd|gbp|eur|cad|aud)(\/|$)/i.test(loc))).toBe(false)
  expect(sitemap.url()).not.toContain('currency')
})

test('Bogotá page converts beside its price guide', async ({ page }) => {
  await page.goto('/colombia/bogota')
  await expect(page.getByRole('heading', { name: 'Prices in Bogotá' })).toBeVisible()
  await expect(page.getByText('COP 12,000 to 22,000', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Colombian peso (COP)')).toHaveValue('31,544')
  await page.getByLabel('US dollars (USD)').fill('20')
  await expect(page.getByLabel('Colombian peso (COP)')).toHaveValue('63,088')
  await page.getByRole('button', { name: 'Prices in Bogotá' }).click()
  await page.getByRole('option', { name: 'Cartagena' }).click()
  await expect(page).toHaveURL(/\/colombia\/cartagena$/)
  await expect(page.getByRole('heading', { name: 'Prices in Cartagena' })).toBeVisible()
})

test.describe('with the service worker', () => {
  // The suite blocks service workers so stubbed rates reach the page; these tests are about the worker itself.
  test.use({ serviceWorkers: 'allow' })

  test('robots.txt and sitemap.xml stay files after the service worker is ready', async ({ page }) => {
    await page.goto('/colombia')
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })

    await page.goto('/robots.txt')
    await expect(page).toHaveURL(/\/robots\.txt$/)
    await expect(page.locator('body')).toContainText('Sitemap: https://costthere.com/sitemap.xml')

    await page.goto('/sitemap.xml')
    await expect(page).toHaveURL(/\/sitemap\.xml$/)
    await expect(page.locator('body')).toContainText('https://costthere.com/colombia')
    await expect(page.locator('body')).toContainText('https://costthere.com/peru')
    await expect(page.locator('body')).toContainText('https://costthere.com/colombia/bogota')
  })
})

test('serves Bogotá prices in the HTML without the app shell', async ({ request }) => {
  const response = await request.get('/colombia/bogota')
  expect(response.ok()).toBeTruthy()
  const html = await response.text()
  expect(html).toContain('Casual lunch')
  expect(html).toContain('COP 12,000 to 22,000')
  expect(html).not.toContain('Casual lunch is COP 12,000 to 22,000')
  expect(html).toContain('https://costthere.com/colombia/bogota')
  expect(html).toContain(
    'Each price names the page it was quoted from and the date that quote was last re-fetched',
  )
  expect(html).toMatch(/<p class="guide-source">(Verified|Checked by hand) against <a href="https:\/\//)
  expect(html.toLowerCase()).not.toContain('live price')
  expect(html.toLowerCase()).not.toContain('will be charged')
  expect(html).not.toContain('id="root"')
})

test.describe('with the service worker', () => {
  // The suite blocks service workers so stubbed rates reach the page; these tests are about the worker itself.
  test.use({ serviceWorkers: 'allow' })

  test('keeps a rate after going offline', async ({ page, context }) => {
    await page.goto('/colombia')
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })
    await expect(page.getByLabel('Colombian peso (COP)')).toHaveValue('31,544')
    await context.setOffline(true)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByText(/Offline|Saved snapshot|Live/)).toBeVisible()
    await expect(page.getByLabel('Colombian peso (COP)')).toHaveValue('31,544')
  })
})

test('a trip starts in Cusco, adds Bogotá, and converts in each guide’s currency', async ({ page, browser, request }) => {
  const today = todayOnThisPhone()
  const tomorrow = addDays(today, 1)

  const tripShell = await request.get('/trip')
  expect(tripShell.ok()).toBeTruthy()
  expect(await tripShell.text()).toContain('name="robots" content="noindex"')
  const planShell = await request.get('/trip/new')
  expect(planShell.ok()).toBeTruthy()
  expect(await planShell.text()).toContain('name="robots" content="noindex"')

  const cuscoDoc = await request.get('/peru/cusco')
  expect(await cuscoDoc.text()).not.toContain('noindex')

  await page.goto('/peru/cusco')
  await page.getByRole('button', { name: 'Plan a trip' }).click()
  await expect(page.getByRole('heading', { level: 1, name: "Budget the whole trip, stop by stop." })).toBeVisible()
  await page.getByRole('button', { name: 'Plan my trip' }).click()
  const stops = page.getByRole('list', { name: "Stops, in the order you'll visit" })
  const cuscoRow = stops.getByRole('listitem').filter({ has: page.getByText('Cusco', { exact: true }) })
  await expect(cuscoRow.getByText('Peru', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Next: dates' }).click()
  await page.getByRole('button', { name: formatDayName(today), exact: true }).click()
  if (tomorrow.slice(0, 7) !== today.slice(0, 7)) {
    await page.getByRole('button', { name: 'Next month' }).click()
  }
  await page.getByRole('button', { name: formatDayName(tomorrow), exact: true }).click()
  await page.getByRole('button', { name: 'Next: nights' }).click()
  await page.getByRole('button', { name: 'Make my trip' }).click()
  await expect(page.getByText('Kept on this phone')).toBeVisible()
  await page.getByRole('link', { name: 'Open your trip' }).click()
  await expect(page).toHaveURL(new RegExp(`/trip\\?stops=cusco\\.${today}\\.${tomorrow}$`))
  await expect(page.getByRole('button', { name: 'Price guide Cusco' })).toBeVisible()
  await expect(page.getByLabel('Peruvian sol (PEN)')).toBeVisible()

  await page.goto('/colombia/bogota')
  await page.getByRole('button', { name: /^Trip: / }).filter({ hasText: 'Add Bogotá to your trip' }).click()
  const add = page.getByRole('dialog', { name: 'Your trip' })
  const bogotaRow = add.locator('.trip-stop', { has: page.getByText('Bogotá', { exact: true }) })
  await expect(bogotaRow.getByText('Colombia', { exact: true })).toBeVisible()
  await add.getByRole('button', { name: 'Save trip' }).click()
  await expect(page).toHaveURL(new RegExp(`/trip\\?stops=cusco\\.${today}\\.${tomorrow}(~|%7E)bogota$`))
  await expect(page.locator('.trip-list li')).toHaveText([/^Cusco, /, 'Bogotá, dates not set'])
  await expect(page.getByLabel('Peruvian sol (PEN)')).toBeVisible()

  await page.getByRole('button', { name: 'Price guide Cusco' }).click()
  await page.getByRole('option', { name: 'Bogotá' }).click()
  await expect(page.getByLabel('Colombian peso (COP)')).toBeVisible()
  await expect(page.getByLabel('Peruvian sol (PEN)')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Bogotá price guide' }).getByText('COP 12,000 to 22,000')).toBeVisible()
  const shareUrl = page.url()

  await page.goto('/peru/cusco')
  await page.getByRole('button', { name: /^Add to daily spend: Coffee/ }).first().click()
  await page.goto(shareUrl)
  const total = page.getByRole('region', { name: 'Trip total' })
  await expect(total.getByText(/^\D*\d[\d,]* to \D*\d[\d,]*$/).first()).toBeVisible()
  await expect(total.getByText("At today's reference rate. Cards and cash will cost more.")).toBeVisible()
  await total.getByText('Breakdown').click()
  await expect(total.getByRole('heading', { name: 'Peru' })).toBeVisible()
  await expect(total.getByText(/^Cusco: S\/ .+ a day, 1 night$/)).toBeVisible()
  await expect(total.getByRole('heading', { name: 'Not counted' })).toBeVisible()
  await expect(total.getByRole('link', { name: 'Bogotá: no nights set' })).toHaveAttribute('href', '/colombia/bogota')
  expect(page.url()).toBe(shareUrl)
  const kept = JSON.parse((await page.evaluate(() => localStorage.getItem('trip-money.colombia-trip.v1'))) ?? '{}')
  expect(Object.keys(kept).sort()).toEqual(['stops', 'v'])
  for (const stop of kept.stops) {
    expect(Object.keys(stop).every((key) => ['kind', 'slug', 'name', 'start', 'end'].includes(key))).toBe(true)
  }

  const guest = await browser.newContext()
  const guestPage = await guest.newPage()
  await guestPage.goto(shareUrl)
  await expect(guestPage.locator('.trip-list li')).toHaveText([/^Cusco, /, 'Bogotá, dates not set'])
  await expect(guestPage.getByLabel('Peruvian sol (PEN)')).toBeVisible()
  await expect(guestPage.getByRole('button', { name: 'Keep on this phone' })).toBeVisible()
  expect(await guestPage.evaluate(() => localStorage.getItem('trip-money.colombia-trip.v1'))).toBeNull()
  await expect(
    guestPage.getByRole('region', { name: 'Trip total' }).getByText("No total yet. Pick a day's spending on a stop's guide."),
  ).toBeVisible()
  // "Verified" appears only on a price's own source line, beside its source and date.
  const verifiedMentions = ((await guestPage.locator('body').innerText()).toLowerCase().match(/verified/g) ?? []).length
  expect(verifiedMentions).toBe(await guestPage.locator('.guide-source', { hasText: 'Verified against' }).count())
  await guest.close()
})

test('an old Colombia trip link still opens', async ({ page }) => {
  await page.goto('/trip?stops=bogota.2026-11-01.2026-11-04~o.Villa de Leyva.2026-11-04.2026-11-08')
  await expect(page.locator('.trip-list li')).toHaveText([
    'Bogotá, 1 Nov 2026 to 4 Nov 2026',
    'Villa de Leyva, 4 Nov 2026 to 8 Nov 2026',
  ])
  await expect(page.getByRole('alert')).toHaveCount(0)
})
