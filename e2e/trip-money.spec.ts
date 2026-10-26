import { expect, test } from '@playwright/test'
import { countryForDate, todayInTripTz } from '../src/features/trip/itinerary'

const RATES = [
  { date: '2026-09-14', base: 'GBP', quote: 'COP', rate: 4172.8 },
  { date: '2026-09-14', base: 'GBP', quote: 'PEN', rate: 4.5528 },
]

test.beforeEach(async ({ page }) => {
  await page.route('https://api.frankfurter.dev/**', async (route) => {
    await route.fulfill({ json: RATES })
  })
})

test('home opens the country for today', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(new RegExp(`/${countryForDate(todayInTripTz())}$`))
})

test('opens Colombia and converts ten pounds', async ({ page }) => {
  await page.goto('/colombia')
  await expect(page).toHaveURL(/\/colombia$/)
  await expect(page.getByRole('heading', { name: 'CostThere' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Colombia', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByLabel('Colombian pesos (COP)')).toHaveValue('41,728')
  await expect(page.getByText('Colombia uses the Colombian peso (COP).')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Select a city' })).toBeVisible()
  await expect(page.getByText(/Coffee/)).toBeVisible()
  await expect(page.getByText('Dates still point')).toHaveCount(0)
  await expect(page.getByText(/Rate from 14 Sept$/)).toBeVisible()
  await page.getByRole('link', { name: 'Palomino' }).click()
  await expect(page).toHaveURL(/\/colombia\/palomino$/)
  await expect(page.getByRole('heading', { name: 'Prices in Palomino' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Price guide Palomino' })).toBeVisible()
  await page.getByLabel('Colombian pesos (COP)').fill('20000')
  await expect(page.getByLabel('Pound sterling (GBP)')).toHaveValue('4.79')
})

test('can switch to Peru and back', async ({ page }) => {
  await page.goto('/colombia')
  await page.getByRole('link', { name: 'Peru', exact: true }).click()
  await expect(page).toHaveURL(/\/peru$/)
  await expect(page.getByRole('link', { name: 'Peru', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByLabel('Peruvian soles (PEN)')).toHaveValue('45.53')
  await page.getByRole('link', { name: 'Colombia', exact: true }).click()
  await expect(page).toHaveURL(/\/colombia$/)
})

test('Bogotá page converts beside its price guide', async ({ page }) => {
  await page.goto('/colombia/bogota')
  await expect(page.getByRole('heading', { name: 'Prices in Bogotá' })).toBeVisible()
  await expect(page.getByText('COP 12,000 to 22,000', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Colombian pesos (COP)')).toHaveValue('41,728')
  await page.getByLabel('Pound sterling (GBP)').fill('20')
  await expect(page.getByLabel('Colombian pesos (COP)')).toHaveValue('83,456')
  await page.getByRole('button', { name: 'Price guide Bogotá' }).click()
  await page.getByRole('option', { name: 'Cartagena' }).click()
  await expect(page).toHaveURL(/\/colombia\/cartagena$/)
  await expect(page.getByRole('heading', { name: 'Prices in Cartagena' })).toBeVisible()
})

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

test('serves Bogotá prices in the HTML without the app shell', async ({ request }) => {
  const response = await request.get('/colombia/bogota')
  expect(response.ok()).toBeTruthy()
  const html = await response.text()
  expect(html).toContain('Casual lunch')
  expect(html).toContain('COP 12,000 to 22,000')
  expect(html).toContain('https://costthere.com/colombia/bogota')
  expect(html.toLowerCase()).not.toContain('verified')
  expect(html).not.toContain('id="root"')
})

test('keeps a rate after going offline', async ({ page, context }) => {
  await page.goto('/colombia')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await expect(page.getByLabel('Colombian pesos (COP)')).toHaveValue('41,728')
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText(/Offline|Saved snapshot|Live/)).toBeVisible()
  await expect(page.getByLabel('Colombian pesos (COP)')).toHaveValue('41,728')
})
