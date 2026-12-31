// A whole talk, played: somebody in front of you says something, it's signed, you sign back. Nothing here costs anything, and nobody is really heard or read.
//   pnpm look:talk [scene …] [--dark] [--phone] [--low] [--out name]        The pictures are .data/look/<name>.jpg, one row for each scene.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pretendLine } from '../../context/tools/signer/pretend.mjs'
import { pretendRoom } from '../../context/tools/talk/pretend-room.mjs'
import { openChrome, sleep } from './browser.mjs'
import { SCENES } from './talk-scenes.mjs'

const given = process.argv.slice(2),
  has = (flag) => given.includes(flag),
  out = has('--out') ? given[given.indexOf('--out') + 1] : 'talk',
  wanted = given.filter((one) => one in SCENES)
const APP = process.env.KAKITE_ADDRESS ?? 'http://localhost:3400',
  ROOT = resolve(import.meta.dirname, '../..'),
  OUT = join(ROOT, '.data/look', out)
const size = {
  ...(has('--phone')
    ? { width: 390, height: 844 }
    : has('--low')
      ? { width: 1180, height: 640 }
      : { width: 1280, height: 800 }),
  dark: has('--dark'),
}
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })

const broken = []
async function play(name) {
  const {
      camera = 'still',
      reads = [],
      has: remembers = { knows: true, hello: true },
      yes = true,
      steps,
    } = SCENES[name],
    chrome = await openChrome({ camera: join(ROOT, `context/tools/films/${camera}.mjpeg`) })
  const page = await chrome.page(`${APP}/manifest.webmanifest`, size, {
    before: `${pretendLine({ opensMs: 500, startsMs: 500, reads })};${pretendRoom()}`,
  })
  await page.run(`localStorage.setItem('kakite-first-minute', 'done')`)
  await page.run(`localStorage.setItem('kakite-talk', ${JSON.stringify(JSON.stringify(remembers))})`)
  await page.run(`localStorage.setItem('kakite-camera', '${yes ? '{"yes":true}' : '{}'}')`)
  await page.go(`${APP}/in-person`)
  const shots = [],
    button = (words) =>
      `[...document.querySelectorAll('button, [role=menuitem], a')].findLast((one) => one.checkVisibility() && (one.ariaLabel || one.innerText).split('\\n').some((line) => line.trim().startsWith(${JSON.stringify(words)})))`
  const until = async (is, what, ms = 12_000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(80))
      if (await page.run(`Boolean(${is})`)) return true
    broken.push(`${name}: ${what}`)
    return false
  }
  const listens = () => until(`window.__room.some(([, what]) => what.startsWith('listens in'))`, 'it never listened')
  const does = {
    wait: (ms) => sleep(ms),
    look: async (what) => {
      const file = join(OUT, `${name}-${String(shots.length).padStart(2, '0')}.jpg`)
      writeFileSync(file, await page.picture())
      shots.push([`${name}: ${what}`, file])
    },
    // A real press, where it stands. What's covered by something else can't be pressed, and says so.
    press: async (words) => {
      if (!(await until(button(words), `there is no “${words}”`))) return
      const at = await page.run(
        `(() => { const it = ${button(words)}, { left, top, width, height } = it.getBoundingClientRect(), x = left + width / 2, y = top + height / 2; return { x, y, isOpen: it.contains(document.elementFromPoint(x, y)) } })()`,
      )
      if (!at.isOpen) broken.push(`${name}: something lies over “${words}”`)
      await page.click(at.x, at.y)
    },
    // Nobody can be heard before it listens, and on a busy computer that takes longer.
    says: async (words, every = 230) => {
      await listens()
      await page.run(`window.__hears(${JSON.stringify(words)}, ${every})`)
    },
    begins: async (words, every = 230) => {
      await listens()
      await page.run(`void window.__hears(${JSON.stringify(words)}, ${every})`)
    },
    write: (words) => page.write(words),
    enter: () => page.run(`document.activeElement.form?.requestSubmit()`),
    until: (selector) =>
      until(`document.querySelector(${JSON.stringify(selector)})?.checkVisibility()`, `“${selector}” never came`),
    /** Says what the page answers, for finding out why something looks the way it does. */
    ask: async (code) => console.log(name, await page.run(code)),
  }
  await until(`document.querySelector('.talk-desk')`, 'the page never came')
  for (const [what, ...how] of steps) await does[what](...how)
  for (const broke of new Set(page.broken)) broken.push(`${name}: ${broke}`)
  chrome.close()
  return shots
}

// Each has a Chrome of its own with its own camera. More than three at once, and the pictures stutter.
const names = wanted.length ? wanted : Object.keys(SCENES),
  rows = []
for (let i = 0; i < names.length; i += 3) rows.push(...(await Promise.all(names.slice(i, i + 3).map(play))))
const sheet = `${OUT}.jpg`
execFileSync('montage', [
  '-font',
  '/System/Library/Fonts/Helvetica.ttc',
  ...rows.flat().flatMap(([says, file]) => ['-label', says, file]),
  ...`-tile ${size.width < 600 ? 6 : 3}x -geometry ${size.width < 600 ? 320 : 860}x+8+8 -background #111 -fill white -pointsize 20`.split(
    ' ',
  ),
  sheet,
])
console.log(broken.length ? broken.join('\n') : 'Nothing broke.')
console.log(sheet)
process.exit(broken.length ? 1 : 0)
