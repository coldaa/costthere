import { expect, test } from '@playwright/test'

const RATES = [
  { date: '2026-09-14', base: 'GBP', quote: 'COP', rate: 4172.8 },
  { date: '2026-09-14', base: 'GBP', quote: 'PEN', rate: 4.5528 },
]

test.beforeEach(async ({ page }) => {
  await page.route('https://api.frankfurter.dev/**', async (route) => {
    await route.fulfill({ json: RATES })
  })
})

test('opens Colombia by default and converts ten pounds', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/colombia$/)
  await expect(page.getByRole('heading', { name: 'Currency Converter' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Colombia', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByLabel('Colombian pesos (COP)')).toHaveValue('41,728')
  await expect(page.getByText(/Coffee/)).toBeVisible()
  await expect(page.getByText('Dates still point')).toHaveCount(0)
  await expect(page.getByText(/Rate from 14 Sept$/)).toBeVisible()
  await page.getByRole('button', { name: 'Price guide Bogotá' }).click()
  await page.getByRole('option', { name: 'Palomino' }).click()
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
