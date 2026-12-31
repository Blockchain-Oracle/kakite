// Every way into Kakite passes the yes to the camera once, and nothing asks again after it. Goes in as five people and takes a picture of each step.
//   pnpm look:yes          The picture is .data/look/camera-yes.jpg
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { openChrome, sleep } from './browser.mjs'

const APP = process.env.KAKITE_ADDRESS ?? 'http://localhost:3400',
  ROOT = resolve(import.meta.dirname, '../..'),
  OUT = join(ROOT, '.data/look/camera-yes')
const WIDE = { width: 1280, height: 800 },
  PHONE = { width: 390, height: 844 }
const QUESTION = 'Can I use your camera?'
const DONE = { 'kakite-first-minute': 'done' },
  SIGN = 'Sign'

/** What they have already, what they press one after another, and what has to be there in the end. */
const PEOPLE = {
  'skips the practice': { size: WIDE, presses: ['Skip', 'I agree', SIGN], ends: 'camera' },
  'skips, and would rather type': { size: WIDE, dark: true, presses: ['Skip', 'I’d rather type'], ends: 'app' },
  'typed first, signs later': { size: WIDE, has: DONE, presses: [SIGN, 'I agree'], ends: 'camera' },
  'the same on a phone': { size: PHONE, dark: true, has: DONE, presses: [SIGN, 'I agree'], ends: 'camera' },
  'changes their mind': { size: WIDE, has: DONE, presses: [SIGN, 'Back'], ends: 'app' },
}

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
const chrome = await openChrome({ camera: join(ROOT, 'context/tools/films/camera.mjpeg') }),
  wrong = []

async function goIn([who, { size, dark, has = {}, presses, ends }], row) {
  const page = await chrome.page(`${APP}/manifest.webmanifest`, { ...size, dark }, { isNew: true })
  await page.run(`Object.entries(${JSON.stringify(has)}).forEach(([name, is]) => localStorage.setItem(name, is))`)
  await page.go(`${APP}/home`)
  const shots = []
  const shoot = async (what) => {
    const file = join(OUT, `${row}-${shots.length}.jpg`)
    writeFileSync(file, await page.picture())
    shots.push('-label', `${who}: ${what}`, file)
  }
  const until = async (is, what) => {
    for (const end = Date.now() + 12_000; Date.now() < end; await sleep(100)) if (await page.run(is)) return true
    wrong.push(`${who}: ${what}`)
    return false
  }
  for (const words of presses) {
    const button = `[...document.querySelectorAll('button')].find((one) => one.checkVisibility() && (one.ariaLabel || one.innerText).trim().startsWith(${JSON.stringify(words)}))`
    if (!(await until(`Boolean(${button})`, `there is no “${words}”`))) break
    await sleep(1200)
    // The line comes word by word.
    if (await page.run(`document.body.innerText.includes('I agree')`)) await sleep(1500)
    if (words === 'I agree' || words === 'Back' || words.includes('type')) await shoot('the question')
    await page.run(`${button}.click()`)
  }
  await sleep(2500)
  await shoot('after it')
  const asks = await page.run(`document.body.innerText.includes(${JSON.stringify(QUESTION)})`)
  if (asks) wrong.push(`${who}: it still asks`)
  if (ends === 'camera')
    await until(`Boolean(document.querySelector('.watch-panel')?.checkVisibility())`, 'their picture never came')
  for (const broke of new Set(page.broken)) wrong.push(`${who}: ${broke}`)
  return shots
}

const shots = await Promise.all(Object.entries(PEOPLE).map(goIn))
chrome.close()
const sheet = `${OUT}.jpg`
execFileSync('montage', [
  '-font',
  '/System/Library/Fonts/Helvetica.ttc',
  ...shots.flat(),
  '-tile',
  '4x',
  '-geometry',
  '620x480+10+10',
  sheet,
])
console.log(wrong.length ? wrong.join('\n') : 'Asked once, everywhere.')
console.log(sheet)
process.exit(wrong.length ? 1 : 0)
