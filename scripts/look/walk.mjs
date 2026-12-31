// Walks the same way through the prototype and through Kakite, and says after every step what is different.
// It can't say whether a page makes sense. For that, look at strip.jpg first: our pictures in order, each with what was pressed before it.
// usage: pnpm walk <name> [--app http://localhost:3400 | --app mac] [--dark]     The ways are in walks/. Ends with 1 when something is different.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { PROTOTYPE, macWindow, openChrome, openPrototype, sleep } from './browser.mjs'
import { press, see } from './see.mjs'

const [name, ...rest] = process.argv.slice(2),
  option = (flag, or) => (rest.includes(flag) ? rest[rest.indexOf(flag) + 1] : or)
const way = JSON.parse(readFileSync(join(import.meta.dirname, 'walks', `${name}.json`), 'utf8'))
const at = option('--app', process.env.KAKITE_ADDRESS ?? 'http://localhost:3400'),
  size = { width: 1280, height: 800, dark: rest.includes('--dark') }
const pictures = resolve(import.meta.dirname, '../../.data/walks', name)
mkdirSync(pictures, { recursive: true })

const stopPrototype = await openPrototype(),
  chrome = await openChrome()
const end = (code) => {
  chrome.close()
  stopPrototype()
  process.exit(code)
}
setTimeout(() => {
  console.log('Stopped: it took more than two minutes.')
  end(2)
}, 120_000).unref()

const proto = await chrome.page(PROTOTYPE + way.prototype, size)
const app =
  at === 'mac' ? await macWindow(process.env.KAKITE_LOOK ?? 9555, size) : await chrome.page(at + way.app, size)
if (at === 'mac') {
  await app.run('localStorage.clear()')
  await app.reload()
}
await sleep(3000)
// Its own frame takes some of the prototype's height. So its window gets as much more, and both rooms are the same size.
await proto.resize(size.height + Math.round(size.height - (await see(proto)).height))
await sleep(way.first ?? 800)

let faults = 0
const strip = []
const tell = (what) => {
  faults++
  console.log(`  ✗ ${what}`)
}
const missing = (from, to) => from.filter((one) => !to.includes(one))
for (const [
  i,
  { name: says, press: both = [], prototype = both, app: ours = both, wait = 1200, mayDiffer = [] },
] of way.steps.entries()) {
  console.log(`${i + 1}. ${says}`)
  for (const [side, page, list] of [
    ['prototype', proto, prototype],
    ['app', app, ours],
  ])
    for (const one of list) {
      const problem = one.startsWith('write:') ? void (await page.write(one.slice(6))) : await press(page, one)
      if (problem) tell(`${side}: ${problem}`)
    }
  await sleep(wait)
  const [want, have] = await Promise.all([see(proto), see(app)]),
    names = ({ press: all }) => all.map((one) => one.name).filter((one) => !mayDiffer.includes(one))
  const lines = ({ words, press: all }) =>
    Object.keys(words).filter((one) => !mayDiffer.includes(one) && !all.some((button) => button.name === one))
  for (const [what, list] of [
    ['missing to press', missing(names(want), names(have))],
    ['to press, but not in the prototype', missing(names(have), names(want))],
    ['missing words', missing(lines(want), lines(have))],
    ['words that aren’t in the prototype', missing(lines(have), lines(want))],
  ])
    if (list.length) tell(`${what}: ${list.join(' | ')}`)
  for (const one of have.press) if (one.under) tell(`“${one.name}” can’t be pressed: “${one.under}” lies on top of it`)
  for (const [word, theirs] of Object.entries(want.words)) {
    const mine = have.words[word]
    if (!mine) continue
    const wrong = ['font', 'weight', 'colour']
      .filter((key) => theirs[key] !== mine[key])
      .map((key) => `${key} ${mine[key]}, not ${theirs[key]}`)
    if (Math.abs(theirs.size - mine.size) > Math.max(1, theirs.size * 0.05))
      wrong.push(`size ${mine.size}, not ${theirs.size}`)
    const off = Math.max(Math.abs(theirs.box[0] - mine.box[0]), Math.abs(theirs.box[1] - mine.box[1]))
    if (off > 24) wrong.push(`${off} pixels away from its place`)
    if (wrong.length) tell(`“${word}”: ${wrong.join('; ')}`)
  }
  const never = [...have.press.map((one) => one.name), ...Object.keys(have.words)].filter((one) =>
    way.never?.some((word) => one.toLowerCase().includes(word.toLowerCase())),
  )
  for (const one of new Set(never)) tell(`“${one}” must never be on this way`)
  for (const [side, page] of [
    ['prototype', proto],
    ['app', app],
  ])
    writeFileSync(join(pictures, `${i + 1}-${side}.jpg`), await page.picture())
  strip.push(
    '-label',
    `${i + 1}. ${ours.length ? `pressed: ${ours.join(', ')}` : i ? `did nothing for ${wait / 1000} s` : 'opened it'}`,
    join(pictures, `${i + 1}-app.jpg`),
  )
}
execFileSync('montage', [
  '-font',
  '/System/Library/Fonts/Helvetica.ttc',
  ...strip,
  '-tile',
  '2x',
  '-geometry',
  '900x+12+12',
  '-background',
  '#111',
  '-fill',
  'white',
  '-pointsize',
  '22',
  join(pictures, 'strip.jpg'),
])
for (const what of new Set(app.broken)) tell(`the page broke: ${what}`)
console.log(
  `\n${way.who}\nDoes every page make sense to them, after what they just did? Look first: ${join(pictures, 'strip.jpg')}`,
)
console.log(faults ? `\n${faults} differences. The pictures: ${pictures}` : `\nThe same. The pictures: ${pictures}`)
end(faults ? 1 : 0)
