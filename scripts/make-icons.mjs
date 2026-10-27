import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'public', 'logo.png')
const dir = join(root, 'public')
const SIZE = 2048

function ffmpeg(args, options = {}) {
  return execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], options)
}

function readRgba(path, width, height) {
  return ffmpeg(['-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1'], {
    maxBuffer: width * height * 4 + 1024,
  })
}

function writePng(path, width, height, pixels, size = width) {
  const args = [
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    `${width}x${height}`,
    '-i',
    'pipe:0',
    '-frames:v',
    '1',
  ]
  if (size !== width) args.push('-vf', `scale=${size}:${size}:flags=lanczos,format=rgba`)
  args.push('-pix_fmt', 'rgba', path)
  ffmpeg(args, { input: pixels })
}

function resizePng(from, to, size) {
  ffmpeg(['-i', from, '-vf', `scale=${size}:${size}:flags=lanczos,format=rgba`, '-pix_fmt', 'rgba', to])
}

function pixel(buf, width, x, y) {
  const i = (y * width + x) * 4
  return [buf[i], buf[i + 1], buf[i + 2]]
}

function invertMark(rgba) {
  const corners = [
    pixel(rgba, SIZE, 0, 0),
    pixel(rgba, SIZE, SIZE - 1, 0),
    pixel(rgba, SIZE, 0, SIZE - 1),
    pixel(rgba, SIZE, SIZE - 1, SIZE - 1),
  ]
  const yellow = corners
    .reduce((acc, [r, g, b]) => [acc[0] + r, acc[1] + g, acc[2] + b], [0, 0, 0])
    .map((value) => Math.round(value / corners.length))
  const [yr, yg, yb] = yellow

  const out = Buffer.alloc(SIZE * SIZE * 4)
  let minX = SIZE
  let minY = SIZE
  let maxX = 0
  let maxY = 0

  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const i = (y * SIZE + x) * 4
      // Yellow sits at B≈18, the white mark at B≈253. Knock the field out hard.
      const t = Math.min(1, Math.max(0, (rgba[i + 2] - 40) / 200))
      const alpha = Math.round(t * 255)
      out[i] = yr
      out[i + 1] = yg
      out[i + 2] = yb
      out[i + 3] = alpha
      if (alpha > 24) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const side = Math.ceil(Math.max(maxX - minX + 1, maxY - minY + 1) * 1.08)
  const left = Math.max(0, Math.round(cx - side / 2))
  const top = Math.max(0, Math.round(cy - side / 2))
  const crop = Math.min(side, SIZE - left, SIZE - top)
  const cropped = Buffer.alloc(crop * crop * 4)

  for (let y = 0; y < crop; y += 1) {
    const srcStart = ((top + y) * SIZE + left) * 4
    out.copy(cropped, y * crop * 4, srcStart, srcStart + crop * 4)
  }

  return { pixels: cropped, size: crop }
}

const rgba = readRgba(src, SIZE, SIZE)
const mark = invertMark(rgba)
const markPath = join(dir, 'logo-mark.png')
writePng(markPath, mark.size, mark.size, mark.pixels, 256)
resizePng(markPath, join(dir, 'favicon.png'), 32)

for (const [name, size] of [
  ['pwa-512x512.png', 512],
  ['pwa-192x192.png', 192],
  ['apple-touch-icon.png', 180],
]) {
  resizePng(src, join(dir, name), size)
}
