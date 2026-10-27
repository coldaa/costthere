import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, type Plugin } from 'vitest/config'
import { DEFAULT_SITE_URL, loadCatalogue, renderHomePage, repoRoot } from './scripts/render-guides.mjs'

const root = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(root, 'index.html'),
        place: path.resolve(root, 'place.html'),
      },
    },
  },
  plugins: [
    landingPage(),
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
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
      if (!css || css.type !== 'asset') return
      this.emitFile({
        type: 'asset',
        fileName: 'home.html',
        source: renderHomePage({
          catalogue,
          stylesheetHref: `/${css.fileName}`,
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
        if (!serveLanding(pathname)) return next()
        res.statusCode = 200
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.end(
          renderHomePage({
            catalogue,
            stylesheetHref: '/src/index.css',
            siteUrl: process.env.SITE_URL || DEFAULT_SITE_URL,
          }),
        )
      })
    },
  }
}

function serveLanding(pathname: string) {
  if (pathname === '/') return true
  const match = pathname.match(/^\/([^/]+)\/?$/)
  if (!match || match[1].includes('.')) return false
  return match[1] !== 'colombia' && match[1] !== 'peru'
}
