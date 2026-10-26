import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'app-icon.png')
const dir = join(root, 'public')

const sizes = [
  ['pwa-512x512.png', 512],
  ['pwa-192x192.png', 192],
  ['apple-touch-icon.png', 180],
  ['favicon.png', 32],
]

for (const [name, size] of sizes) {
  execFileSync('sips', ['-z', String(size), String(size), src, '--out', join(dir, name)])
}
