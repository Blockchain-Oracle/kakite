// Draws every icon a phone asks for from the one mark. Run it again only when the mark changes:
// node apps/web/scripts/icons.mjs
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { BookOpenText, Captions, Hand, Phone } from 'lucide-react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const require = createRequire(import.meta.url)
const sharp = createRequire(require.resolve('next/package.json'))('sharp')

const [PINK, INK] = ['#ffd3e3', '#1b131c']
/** The K, 48 × 46, as in packages/ui/src/components/mark.tsx. */
const MARK = '<path d="M2 9a5.6 5.6 0 0 1 11.2 0v29A5.6 5.6 0 0 1 2 38Z"/><path d="M16 20V7a5.4 5.4 0 0 1 10.8 0v5l8.7-8.5a5.35 5.35 0 1 1 7.5 7.6L27.8 26.3l14.1 7.2a5.4 5.4 0 1 1-5 9.6l-15.2-8C16.6 32.4 16 27.4 16 20Z"/>'

/** The mark in the middle of a square of 100, `wide` across. */
const markAt = (wide, colour) => `<g fill="${colour}" transform="translate(${50 - wide * 0.485} ${50 - wide * 0.48}) scale(${wide / 48})">${MARK}</g>`
const square = (inside) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${inside}</svg>`
const full = `<rect width="100" height="100" fill="${PINK}"/>`
const tile = `<rect width="100" height="100" rx="23" fill="${PINK}"/>`
const drawn = (Icon) => `<g transform="translate(23 23)">${renderToStaticMarkup(createElement(Icon, { size: 54, color: INK, strokeWidth: 2.2 }))}</g>`

const icons = join(import.meta.dirname, '../public/icons')
mkdirSync(icons, { recursive: true })
const save = (inside, size, file) => sharp(Buffer.from(square(inside)), { density: 72 * (size / 100) }).resize(size, size).png({ compressionLevel: 9, palette: true }).toFile(file)

await Promise.all([
  save(tile + markAt(60, INK), 192, join(icons, 'app-192.png')),
  save(tile + markAt(60, INK), 512, join(icons, 'app-512.png')),
  // Phones cut this one to their own shape, so nothing sits outside the middle 80%.
  save(full + markAt(50, INK), 512, join(icons, 'any-shape-512.png')),
  // Android colours this one itself, to match the wallpaper.
  save(markAt(50, '#000'), 512, join(icons, 'one-colour-512.png')),
  save(full + markAt(56, INK), 180, join(import.meta.dirname, '../app/apple-icon.png')),
  ...Object.entries({ sign: Hand, read: BookOpenText, videos: Captions, calls: Phone }).map(([job, Icon]) => save(tile + drawn(Icon), 96, join(icons, `${job}-96.png`))),
])
