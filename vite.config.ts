import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, type Plugin } from 'vitest/config'
import { DEFAULT_SITE_URL, loadCatalogue, renderHomePage, renderNotFound, renderPlacePage, repoRoot } from './scripts/render-guides.mjs'
import { isAppShellPath, isLandingPath, isViteAssetPath } from './scripts/surface.mjs'

const root = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(root, 'src'),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(root, 'index.html'),
        place: path.resolve(root, 'place.html'),
        homeTrip: path.resolve(root, 'src/home-trip.ts'),
      },
    },
  },
  plugins: [
    tailwindcss(),
    landingPage(),
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'logo-mark.png'],
      manifest: {
        name: 'Trip Money',
        short_name: 'Trip Money',
        description: 'Colombian peso and Peruvian sol prices, with a converter beside them.',
        theme_color: '#003893',
        background_color: '#f4e27a',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        lang: 'en-GB',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        globIgnores: ['**/node_modules/**/*', '**/logo.png', '**/item-icons.png', '**/iconsheet2.png'],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: './src/test/setup.ts',
    exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
  },
})

function landingPage(): Plugin {
  const catalogue = loadCatalogue(repoRoot)

  return {
    name: 'landing-page',
    generateBundle(_options, bundle) {
      const css = Object.values(bundle).find((item) => item.type === 'asset' && item.fileName.endsWith('.css'))
      const tripScript = Object.values(bundle).find(
        (item) =>
          item.type === 'chunk' &&
          typeof item.facadeModuleId === 'string' &&
          item.facadeModuleId.replace(/\\/g, '/').endsWith('/src/home-trip.ts'),
      )
      if (!css || css.type !== 'asset') {
        throw new Error('landing page needs a CSS asset')
      }
      if (!tripScript || tripScript.type !== 'chunk') {
        throw new Error('landing page needs the home-trip script')
      }
      this.emitFile({
        type: 'asset',
        fileName: 'home.html',
        source: renderHomePage({
          catalogue,
          stylesheetHref: `/${css.fileName}`,
          tripScriptHref: `/${tripScript.fileName}`,
          siteUrl: process.env.SITE_URL || DEFAULT_SITE_URL,
        }),
      })
    },
    closeBundle: {
      order: 'pre',
      handler() {
        const dist = path.join(root, 'dist')
        const index = path.join(dist, 'index.html')
        if (!fs.existsSync(index)) return
        fs.copyFileSync(index, path.join(dist, 'app-shell.html'))
      },
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split('?')[0] ?? ''
        const placePage = placePageHtml(catalogue, pathname)
        if (placePage) {
          res.statusCode = 200
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(placePage)
          return
        }
        if (isLandingPath(pathname)) {
          res.statusCode = 200
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(
            renderHomePage({
              catalogue,
              stylesheetHref: '/src/index.css',
              siteUrl: process.env.SITE_URL || DEFAULT_SITE_URL,
            }),
          )
          return
        }
        const slugs = catalogue.countries.map((country) => country.slug)
        if (isAppShellPath(pathname, slugs) || isViteAssetPath(pathname)) return next()
        res.statusCode = 404
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.end(renderNotFound({ stylesheetHref: '/src/index.css' }))
      })
    },
  }
}

function placePageHtml(catalogue: ReturnType<typeof loadCatalogue>, pathname: string) {
  const match = pathname.match(/^\/([a-z]+)\/([a-z]+)\/?$/)
  if (!match) return null
  const country = catalogue.countries.find((item) => item.slug === match[1])
  const place = catalogue.places.find((item) => item.countrySlug === match[1] && item.slug === match[2])
  if (!country || !place) return null
  const siblings = catalogue.places
    .filter((other) => other.countrySlug === place.countrySlug && other.slug !== place.slug)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
  return renderPlacePage({
    place,
    country,
    siblings,
    siteUrl: process.env.SITE_URL || DEFAULT_SITE_URL,
    stylesheetHref: '/src/index.css',
    converterTags: `<script type="module">
      import { injectIntoGlobalHook } from '/@react-refresh'
      injectIntoGlobalHook(window)
      window.$RefreshReg$ = () => {}
      window.$RefreshSig$ = () => (type) => type
    </script>
    <script type="module" src="/@vite/client"></script>
    <script type="module" src="/src/place-converter.tsx"></script>`,
  })
}
