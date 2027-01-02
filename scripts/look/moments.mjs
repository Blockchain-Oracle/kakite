// Every moment of the prototype beside ours: words, letters, sizes, colours and places.
//   pnpm moments                    opens the workbench and stays, to look at by hand
//   pnpm moments 13                 all of step 13, on the Mac and on the web, light
//   pnpm moments 13-seen 2-near     only these.    mac.you.light  a page where nothing happens
//   … --dark  --mac  --web          only one of the two.    --pictures  both side by side, in .data/moments (throw them away afterwards)
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { openBench } from './bench.mjs'
import { openChrome, openPrototype, PROTOTYPE, sleep } from './browser.mjs'
import { differences } from './differences.mjs'
import { see } from './see.mjs'

const AT_ONCE = 3,
  BEGINS_AFTER_MS = 2_200,
  /** What a film of the prototype is about can come only at its end. */
  COMES_AFTER_MS = {
    '2-quick': 8_200,
    '2-both': 3_000,
    '2-long': 7_000,
    '2-plain': 8_500,
    '2-unsure': 3_200,
    '2-moved': 5_200,
    '2-nobox': 8_500,
    '2-forty': 9_000,
    '3-lostnot': 5_200,
    '3-unsure': 24_000,
    '3-stop': 8_000,
    '4-how': 9_000,
    '4-unsure': 24_000,
    '9-next': 10_500,
    '9-flip': 9_000,
    '9-only': 9_000,
    '9-left': 9_000,
    '9-link': 9_000,
    '9-failed': 9_000,
    '9-late': 9_500,
    '9-fine': 5_000,
    '9-round': 3_400,
    '9-dates': 4_500,
    '9-scroll': 11_000,
    '9-rests': 10_000,
  },
  SIGNS_FOR_MS = 14_000,
  NOBODY_SIGNS = `[...document.querySelectorAll('iframe')].every((one) => { try { return one.contentWindow.eval('!signing && mode !== "words"') } catch { return true } })`,
  SCREEN = { width: 1400, height: 814 },
  /** The prototype has a bar of its own under the screen. */ ITS_BAR = 86,
  OUT = resolve(import.meta.dirname, '../../.data/moments')
const asked = process.argv.slice(2),
  flags = new Set(asked.filter((one) => one.startsWith('--'))),
  wanted = asked.filter((one) => !one.startsWith('--'))
const closePrototype = await openPrototype(),
  bench = await openBench()
if (!wanted.length) {
  console.log(`${bench.at}/moments.html#mac.home.light\nCtrl+C stops it.`)
  await new Promise(() => {})
}

const light = flags.has('--dark') ? 'dark' : 'light',
  sides = flags.has('--mac') ? ['mac'] : flags.has('--web') ? ['web'] : ['mac', 'web'],
  chrome = await openChrome({ speaks: true })
if (flags.has('--pictures')) {
  rmSync(OUT, { recursive: true, force: true })
  mkdirSync(OUT, { recursive: true })
}
/** Which of them the prototype has. The page itself knows it best. */
async function theirMoments() {
  const page = await chrome.page(`${PROTOTYPE}/whole/#mac.home.light`, SCREEN)
  await page.until(
    'typeof MOMENTS !== "undefined" && typeof K !== "undefined" && Object.values(K.F).some((one) => one.is)',
  )
  const all = JSON.parse(await page.run('JSON.stringify(MOMENTS)'))
  await page.leave()
  return Object.entries(all).flatMap(([step, its]) =>
    Object.entries(its).map(([key, [says, only]]) => ({ step, name: `${step}-${key}`, says, only })),
  )
}
const theirs = await theirMoments()
const looks = wanted.flatMap((want) => {
  if (want.includes('.')) return [{ name: want, says: '', at: want }]
  const its = theirs.filter(({ step, name }) => step === want || name === want)
  if (!its.length) console.log(`The prototype has no “${want}”.`)
  return its.flatMap((one) =>
    sides
      .filter((side) => !one.only || one.only === side[0])
      .map((side) => ({ ...one, at: `${side}.home.${light}.${one.name}` })),
  )
})

const dark = light === 'dark'
async function lookAt({ at }) {
  const ours = await chrome.page(`${bench.at}/moments.html?alone#${at}`, { ...SCREEN, dark }, { isNew: true })
  await ours.until(
    '[...document.querySelectorAll("iframe")].length > 0 && [...document.querySelectorAll("iframe")].every((one) => one.contentWindow?.bench?.stands)',
    25_000,
  )
  const have = await see(ours)
  if (!have.hasIt) {
    await ours.leave()
    return { have }
  }
  // Some things pass by themselves, so ours is photographed the moment it's there.
  const its = flags.has('--pictures') && (await ours.picture())
  const page = await chrome.page(
    `${PROTOTYPE}/whole/#${at}`,
    { ...SCREEN, height: SCREEN.height + ITS_BAR, dark },
    { isNew: true },
  )
  // Its person is filmed while they sign, and nothing that can be read changes meanwhile.
  await sleep(COMES_AFTER_MS[at.split('.').at(-1)] ?? BEGINS_AFTER_MS)
  await page.stands(SIGNS_FOR_MS, NOBODY_SIGNS)
  const want = await see(page)
  if (its) {
    const files = [await page.picture(), its].map((picture, i) => {
      const file = join(OUT, `${at}.${i ? 'ours' : 'prototype'}.jpg`)
      writeFileSync(file, picture)
      return file
    })
    execFileSync('magick', [...files, '-gravity', 'north', '-background', '#111', '+append', join(OUT, `${at}.jpg`)])
    for (const file of files) rmSync(file)
  }
  await Promise.all([ours.leave(), page.leave()])
  return { have, found: differences(want, have) }
}
let same = 0
const notYet = [],
  left = [...looks]
await Promise.all(
  Array.from({ length: Math.min(AT_ONCE, looks.length) }, async () => {
    for (let one = left.shift(); one; one = left.shift()) {
      const { have, found } = await lookAt(one).catch((error) => ({
        have: { broken: [], missing: [] },
        found: [error.message],
      }))
      if (!found) {
        notYet.push(one)
        continue
      }
      const all = [
        ...have.broken.map((what) => `broken: ${what}`),
        ...(have.missing.length ? [`nobody answered: ${have.missing.join(', ')}`] : []),
        ...found,
      ]
      if (!all.length) same += 1
      console.log(`\n${all.length ? '✖' : '✔'} ${one.at}  ${one.says}${all.map((what) => `\n   ${what}`).join('')}`)
    }
  }),
)
if (notYet.length) console.log(`\nNot built yet: ${[...new Set(notYet.map(({ name }) => name))].join(' ')}`)
console.log(`\n${same} of ${looks.length} are the same as the prototype, ${notYet.length} aren’t built yet.`)
chrome.close()
closePrototype()
await bench.close()
process.exit(0)
