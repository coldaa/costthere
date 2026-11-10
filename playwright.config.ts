import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  webServer: {
    command: 'npm run build && npx serve dist -l 4174',
    port: 4174,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
  use: {
    baseURL: 'http://127.0.0.1:4174',
    locale: 'en-US',
    viewport: { width: 412, height: 915 },
    // Page routes cannot see requests a service worker makes, so stubbed rates would leak to the live API.
    serviceWorkers: 'block',
  },
  projects: [
    {
      name: 'pixel',
      use: {
        ...devices['Pixel 7'],
        viewport: { width: 412, height: 915 },
      },
    },
  ],
})
