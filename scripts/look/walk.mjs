// Walks the same way through the prototype and through Kakite, and says after every step what is different.
// It can't say whether a page makes sense. For that, look at strip.jpg first: our pictures in order, each with what was pressed before it.
// usage: pnpm walk <name> [--app http://localhost:3400 | --app mac] [--dark]     The ways are in walks/. Ends with 1 when something is different.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { PROTOTYPE, macWindow, openChrome, openPrototype, sleep } from './browser.mjs'
import { differences } from './differences.mjs'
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
const strip = [],
  pairs = []
const tell = (what) => {
  faults++
  console.log(`  ✗ ${what}`)
}
const shows = async (page, words) => {
  for (const from = Date.now(); Date.now() - from < 9000; await sleep(100))
    if (Object.keys((await see(page)).words).some((one) => one.includes(words))) return
  return `${page === app ? 'app' : 'prototype'}: “${words}” never came`
}
for (const [
  i,
  { name: says, press: both = [], prototype = both, app: ours = both, until, wait = 1200, mayDiffer = [] },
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
  if (until) {
    const lost = (await Promise.all([shows(proto, until), shows(app, until)])).filter(Boolean)
    for (const problem of lost) tell(problem)
    if (lost.length) {
      for (const [side, page] of [
        ['prototype', proto],
        ['app', app],
      ])
        writeFileSync(join(pictures, `lost-${side}.jpg`), await page.picture())
      console.log(`\nLost at step ${i + 1}. Look at lost-prototype.jpg and lost-app.jpg in ${pictures}`)
      end(1)
    }
  }
  await sleep(wait)
  const [want, have] = await Promise.all([see(proto), see(app)])
  for (const one of differences(want, have, mayDiffer)) tell(one)
  const never =
    i &&
    [...have.press.map((one) => one.name), ...Object.keys(have.words)].filter((one) =>
      way.never?.some((word) => one.toLowerCase().includes(word.toLowerCase())),
    )
  for (const one of new Set(never || [])) tell(`“${one}” must never be on this way`)
  for (const [side, page] of [
    ['prototype', proto],
    ['app', app],
  ]) {
    const file = join(pictures, `${i + 1}-${side}.jpg`)
    writeFileSync(file, await page.picture())
    pairs.push('-label', `${i + 1}. ${side}`, file)
  }
  strip.push(
    '-label',
    `${i + 1}. ${ours.length ? `pressed: ${ours.join(', ')}` : i ? `did nothing for ${wait / 1000} s` : 'opened it'}`,
    join(pictures, `${i + 1}-app.jpg`),
  )
}
const sheet = (list, file) =>
  execFileSync(
    'montage',
    ['-font', '/System/Library/Fonts/Helvetica.ttc', ...list].concat(
      '-tile 2x -geometry 900x+12+12 -background #111 -fill white -pointsize 22'.split(' '),
      join(pictures, file),
    ),
  )
sheet(strip, 'strip.jpg')
sheet(pairs, 'pairs.jpg')
for (const what of new Set(app.broken)) tell(`the page broke: ${what}`)
console.log(
  `\n${way.who}\nDoes every page make sense to them, after what they just did? Look first: ${join(pictures, 'strip.jpg')}`,
)
console.log(faults ? `\n${faults} differences. The pictures: ${pictures}` : `\nThe same. The pictures: ${pictures}`)
end(faults ? 1 : 0)
