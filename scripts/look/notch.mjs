// The notch over somebody's app, invisibly, with a filmed person where the camera would be. Every moment as a picture.
//   pnpm notch            the camera: opens it, folds it, drags it open again, closes it
//   pnpm notch dark       the camera with another film, from context/tools/films
//   pnpm notch asks       any scene from notch-scenes.mjs
// It uses the open live pages of `pnpm app`, so what's saved is what's seen. Nothing is written anywhere: the main program's answers are pretended.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { openMac, sleep } from '../../context/tools/hidden-mac.mjs'
import { otherFilm, SCENES } from './notch-scenes.mjs'

const ROOT = resolve(import.meta.dirname, '../..'),
  name = process.argv[2] ?? 'camera',
  scene = SCENES[name] ?? otherFilm,
  film = SCENES[name] ? (scene.film ?? 'still') : name,
  OUT = join(ROOT, '.data/notch', name)
/** A 14-inch MacBook Pro. */
const TOP = { width: 185, height: 32 }

process.env.ELECTRON_RENDERER_URL ??= 'http://localhost:3402'
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
const mac = await openMac({
  film: join(ROOT, 'context/tools/films', `${film}.mjpeg`),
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
    `{ callWays: () => ({ away: [] }), playWays: () => ({ away: [] }), playingNow: () => ({ may: false, apps: [], alternatives: [], ways: { away: [] } }), facts: () => ({ awake: true, shared: false, sounds: [], there: true }),
      audience: () => ({ sharing: false, quiet: false }), besideCall: () => 'moves', makesRoom: () => {}, isMuted: () => false, unmutes: () => true, here: () => ({ cursor: 'box', app: 'Notes', target: 'a box' }), sees: () => ({ when: 'never' }), restAt: () => (${JSON.stringify(TOP)}), calling: () => (${JSON.stringify(TOP)}),
      iconOf: async (id) => (await electron.nativeImage.createThumbnailFromPath('/System/Applications/' + (id === 'com.apple.FaceTime' ? 'FaceTime' : 'Music') + '.app', { width: 128, height: 128 })).toDataURL() }`,
  )
  await mac.over(
    `await fetch('/api/auth/sign-in/anonymous', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); return 1`,
  )
  // They've been through the first visit: they get suggestions, and they've said yes to the camera.
  await mac.over(
    `localStorage.setItem('kakite-suggestions', 'yes'); localStorage.setItem('kakite-camera', JSON.stringify({ yes: true }));
     dispatchEvent(new StorageEvent('storage', { key: 'kakite-camera' })); return 1`,
  )
  await mac.tell('audience', { sharing: false, quiet: false })
  // A desk behind it, so the black shape can be seen.
  await mac.over(`document.documentElement.style.background = 'linear-gradient(#7d97b5, #d8c9bb)'; return 1`)
  await scene({ mac, shoot, sleep, TOP })
} finally {
  mac.close()
}
execFileSync('montage', [
  '-font',
  '/System/Library/Fonts/Helvetica.ttc',
  ...pictures.flatMap(({ file, what }) => ['-label', what, file]),
  '-resize',
  '50%',
  '-gravity',
  'north',
  '-crop',
  scene.crop ?? '700x320+0+0',
  '+repage',
  '-tile',
  '4x',
  '-geometry',
  '460x+8+8',
  join(OUT, 'strip.jpg'),
])
console.log(join(OUT, 'strip.jpg'))
