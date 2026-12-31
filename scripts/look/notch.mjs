// The notch over somebody's app, invisibly, with a filmed person where the camera would be. Every moment as a picture.
//   pnpm notch            opens it, folds it, drags it open again, closes it
//   pnpm notch dark       the same in a dark room. Any film in context/tools/films
// It uses the open live pages of `pnpm app`, so what's saved is what's seen. Nothing is written anywhere: the main program's answers are pretended.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { openMac, sleep } from '../../context/tools/hidden-mac.mjs'

const ROOT = resolve(import.meta.dirname, '../..'),
  name = process.argv[2] ?? 'still',
  OUT = join(ROOT, '.data/notch', name)
/** A 14-inch MacBook Pro. */
const TOP = { width: 185, height: 32 }

process.env.ELECTRON_RENDERER_URL ??= 'http://localhost:3402'
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
const mac = await openMac({
  film: join(ROOT, 'context/tools/films', `${name}.mjpeg`),
  port: Number(process.env.PORT ?? 9361),
  more: ['--use-fake-ui-for-media-stream'],
})
const pictures = []
const shoot = async (what) => {
  const file = join(OUT, `${String(pictures.length).padStart(2, '0')}.png`)
  await mac.shot('over', file)
  const held = await mac.over(`
    const lid = document.querySelector('.lid'), box = lid?.getBoundingClientRect()
    return { size: box && [box.width, box.height].map(Math.round).join(' × '), words: lid?.innerText.replaceAll(/\\s+/g, ' ').trim(),
      camera: document.querySelector('.watch-panel')?.dataset.size,
      press: [...(lid?.querySelectorAll('button') ?? [])].map((b) => b.ariaLabel ?? b.textContent) }`)
  pictures.push({ file, what })
  console.log(`${String(pictures.length - 1).padStart(2, '0')} ${what}\n   ${JSON.stringify(held)}`)
}
try {
  await sleep(2500)
  await mac.pretend(
    `{ callWays: () => ({ away: [] }), playWays: () => ({ away: [] }), playingNow: () => ({ may: false, apps: [] }), audience: () => ({ sharing: false, quiet: false }), besideCall: () => null, restAt: () => (${JSON.stringify(TOP)}) }`,
  )
  await mac.over(
    `await fetch('/api/auth/sign-in/anonymous', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); return 1`,
  )
  // A desk behind it, so the black shape can be seen.
  await mac.over(`document.documentElement.style.background = 'linear-gradient(#7d97b5, #d8c9bb)'; return 1`)
  await shoot('resting')
  await mac.tell('start', { cursor: 'box', app: 'Notes', top: TOP })
  await sleep(900)
  await shoot('the very first time')
  await mac.press('over', 'Use my camera')
  await sleep(2500)
  await shoot('after yes')
  // Another film is only for what's in it.
  if (name !== 'still') {
    for (const s of [4]) {
      await sleep(s * 1000)
      await shoot(`${s} seconds more`)
    }
    process.exitCode = 0
    throw new Error('only that')
  }
  await mac.over(`document.querySelector('.watch-panel .shut')?.click(); return 1`)
  await sleep(1200)
  await mac.tell('start', { cursor: 'box', app: 'Notes', top: TOP })
  for (const ms of [60, 120, 200, 300]) {
    await sleep(ms)
    await shoot(`opening, a moment later (${ms} ms)`)
  }
  await sleep(1500)
  await shoot('open')
  await sleep(3500)
  await shoot('five seconds later')
  await mac.tell('fold')
  await sleep(700)
  await shoot('folded with the key')
  await mac.over(`document.querySelector('.fold-camera')?.click(); return 1`)
  await sleep(700)
  await shoot('pressed, open again')
  await mac.over(`document.querySelector('.watch-panel .shut')?.click(); return 1`)
  await sleep(700)
  await shoot('closed with the ✕')
} catch (error) {
  if (error.message !== 'only that') throw error
} finally {
  mac.close()
}
execFileSync('montage', [
  '-font',
  '/System/Library/Fonts/Helvetica.ttc',
  ...pictures.flatMap(({ file, what }) => ['-label', what, file]),
  '-gravity',
  'north',
  '-crop',
  '900x640+0+0',
  '+repage',
  '-tile',
  '4x',
  '-geometry',
  '460x+8+8',
  join(OUT, 'strip.jpg'),
])
console.log(join(OUT, 'strip.jpg'))
