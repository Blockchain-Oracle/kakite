// For what goes on by itself: films the prototype and Kakite side by side, and compares them moment by moment. A moment is as long as the same big line stands there.
// usage: pnpm film <name> [--app http://localhost:3400 | --app mac] [--dark]     The ways are in films/. Look at film.jpg first, like the person in `who`.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { PROTOTYPE, macWindow, openChrome, openPrototype, sleep } from './browser.mjs'
import { differences } from './differences.mjs'
import { LOOK, press, see } from './see.mjs'

const [name, ...rest] = process.argv.slice(2),
  option = (flag, or) => (rest.includes(flag) ? rest[rest.indexOf(flag) + 1] : or)
const way = JSON.parse(readFileSync(join(import.meta.dirname, 'films', `${name}.json`), 'utf8'))
const at = option('--app', process.env.KAKITE_ADDRESS ?? 'http://localhost:3400'),
  size = { width: 1280, height: 800, dark: rest.includes('--dark') }
const EVERY = 0.7, // seconds between two pictures on the sheet
  LONGEST = 70_000,
  READS = 1200 // a person reads the page before they press
const pictures = resolve(
  import.meta.dirname,
  '../../.data/films',
  name + (at === 'mac' ? '-mac' : '') + (size.dark ? '-dark' : ''),
)
rmSync(pictures, { recursive: true, force: true })
mkdirSync(pictures, { recursive: true })

const stopPrototype = await openPrototype(),
  chrome = await openChrome()
const proto = await chrome.page(
  PROTOTYPE + way.prototype.replace('#web', at === 'mac' ? '#mac' : '#web') + (size.dark ? '.dark' : '.light'),
  at === 'mac' ? { ...size, width: 1440, height: 900 } : size,
)
await sleep(2500)
// Its frame takes some of the prototype's place. So both rooms get the same size: on the web its window grows, on the Mac ours is as big as the window it draws.
let room = size
if (at === 'mac')
  room = {
    ...size,
    ...(await proto.run(
      `(({width,height})=>({width:Math.round(width),height:Math.round(height)}))(document.querySelector('.room').getBoundingClientRect())`,
    )),
  }
else await proto.resize(size.height + Math.round(size.height - (await see(proto)).height))
const app =
  at === 'mac' ? await macWindow(process.env.KAKITE_LOOK ?? 9555, room) : await chrome.page(at + way.app, size)
if (at === 'mac') {
  await app.run('localStorage.clear()')
  await app.reload()
}
await sleep(1500)
// Start both again, together, now that everything is loaded.
await Promise.all([proto.reload(), app.reload()])
await sleep(900)

const LINE = `(()=>{const h=[...document.querySelectorAll('h1:not(.out)')].find(e=>e.checkVisibility());if(!h)return '';const c=h.cloneNode(true);c.querySelectorAll('[aria-hidden]').forEach(e=>e.remove());return c.textContent.replaceAll('’',"'").replace(/\\s+/g,' ').trim()})()`
const REMEMBER = `(()=>{const all=window.moments=[];setInterval(()=>{const line=${LINE};if(!line)return;const {words,press}=${LOOK},now=performance.now();let last=all.at(-1);if(last?.line!==line)all.push(last={line,from:now,words:{},press:[]});last.to=now;Object.assign(last.words,words);for(const one of press){const i=last.press.findIndex(p=>p.name===one.name);if(i<0)last.press.push(one);else last.press[i]=one}},200)})()`

async function goThrough(page, side) {
  await page.run(REMEMBER)
  const from = Date.now(),
    pressed = []
  const comes = async (line) => {
    for (; Date.now() - from < LONGEST; await sleep(80)) if ((await page.run(LINE)).includes(line)) return true
    console.log(`✗ ${side}: “${line}” never came`)
  }
  for (const { on, press: button, wait = READS } of way.presses) {
    if (!(await comes(on))) return pressed
    await sleep(wait)
    const problem = await press(page, button)
    if (problem) console.log(`✗ ${side}: ${problem}`)
    pressed.push({ at: Date.now() / 1000, button })
  }
  await comes(at === 'mac' ? way.mac.end : way.end)
  await sleep(way.rest ?? 3000)
  return pressed
}

const frames = await app.film()
const [, pressed] = await Promise.all([goThrough(proto, 'prototype'), goThrough(app, 'app')])
const [want, have] = await Promise.all([proto.run('window.moments'), app.run('window.moments')])

// A picture every so often, and always the one it came to rest on.
const first = frames[0]?.at ?? 0,
  sheet = []
let last = 0
for (const [i, { at: when, data }] of frames.entries()) {
  const rests = (frames[i + 1]?.at ?? Infinity) - when > EVERY
  if (when - last < EVERY && !rests) continue
  const file = join(pictures, `${String(sheet.length / 3).padStart(3, '0')}.jpg`),
    just = pressed.find((one) => one.at > last && one.at <= when)
  writeFileSync(file, Buffer.from(data, 'base64'))
  sheet.push('-label', `${(when - first).toFixed(1)} s${just ? ` · pressed: ${just.button}` : ''}`, file)
  last = when
}
execFileSync(
  'montage',
  ['-font', '/System/Library/Fonts/Helvetica.ttc', ...sheet].concat(
    '-tile 5x -geometry 380x+6+6 -background #111 -fill white -pointsize 14'.split(' '),
    join(pictures, 'film.jpg'),
  ),
)

const mayDiffer = [...way.mayDiffer, ...(at === 'mac' ? way.mac.mayDiffer : [])]
let faults = 0
const tell = (what) => {
  faults++
  console.log(`  ✗ ${what}`)
}
const seconds = ({ from, to }) => (to - from) / 1000
for (const moment of have) {
  const theirs = want.find((one) => one.line === moment.line)
  console.log(`${moment.line}  (${seconds(moment).toFixed(1)} s)`)
  if (!theirs) {
    tell('the prototype never says this')
    continue
  }
  for (const one of differences(theirs, moment, mayDiffer)) tell(one)
  if (Math.abs(seconds(theirs) - seconds(moment)) > 1.5)
    tell(`in the prototype it stays ${seconds(theirs).toFixed(1)} s`)
}
for (const one of want) if (!have.some((mine) => mine.line === one.line)) tell(`missing: “${one.line}”`)
for (const one of have)
  for (const word of [...one.press.map((button) => button.name), ...Object.keys(one.words)])
    if (way.never?.some((bad) => word.toLowerCase().includes(bad.toLowerCase()))) tell(`“${word}” must never be here`)
for (const what of new Set(app.broken)) tell(`the page broke: ${what}`)
console.log(`\n${way.who}\nDoes every moment make sense to them? Look first: ${join(pictures, 'film.jpg')}`)
console.log(faults ? `${faults} differences.` : 'The same.')
chrome.close()
stopPrototype()
process.exit(faults ? 1 : 0)
