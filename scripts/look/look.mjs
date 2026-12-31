// Pictures of any page of the app, beside each other, to look at like a person who just came there.
//   pnpm look /home /in-person /library [--dark] [--phone] [--out name] [--app http://localhost:3400]
// It's somebody new who has the first visit behind them. The picture is .data/look/<name>.jpg.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { openChrome, sleep } from './browser.mjs'

const given = process.argv.slice(2),
  after = (flag, or) => (given.includes(flag) ? given[given.indexOf(flag) + 1] : or),
  has = (flag) => given.includes(flag)
const app = after('--app', process.env.KAKITE_ADDRESS ?? 'http://localhost:3400'),
  name = after('--out', 'look')
const paths = given.filter((one) => one.startsWith('/'))
const size = { ...(has('--phone') ? { width: 390, height: 844 } : { width: 1280, height: 800 }), dark: has('--dark') }
const folder = resolve(import.meta.dirname, '../../.data/look', name)
mkdirSync(folder, { recursive: true })

const chrome = await openChrome()
const first = await chrome.page(`${app}/you`, size)
await sleep(1500)
await first.run(`localStorage.setItem('kakite-first-minute', 'done')`)
const AT_ONCE = 4,
  files = []
for (let i = 0; i < paths.length; i += AT_ONCE)
  await Promise.all(
    paths.slice(i, i + AT_ONCE).map(async (path, j) => {
      const page = await chrome.page(app + path, size)
      await sleep(4500)
      const file = join(folder, `${String(i + j).padStart(2, '0')}${path.replaceAll('/', '-')}.jpg`)
      writeFileSync(file, await page.picture())
      files[i + j] = ['-label', path, file]
      for (const broke of new Set(page.broken)) console.log(`${path} broke: ${broke}`)
    }),
  )
chrome.close()
const sheet = `${folder}.jpg`
execFileSync(
  'montage',
  ['-font', '/System/Library/Fonts/Helvetica.ttc', ...files.flat()].concat(
    `-tile ${size.width < 600 ? 5 : 3}x -geometry ${size.width < 600 ? 380 : 860}x+10+10 -background #111 -fill white -pointsize 20`.split(
      ' ',
    ),
    sheet,
  ),
)
console.log(sheet)
process.exit(0)
