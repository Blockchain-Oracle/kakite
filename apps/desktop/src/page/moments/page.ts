// One real page of Kakite, with everything outside of it pretended: the Mac, the server, the camera, the microphone, the clock.
// The outside has to stand before a line of the app runs, so the app itself is only fetched at the end.
import { everyMoment, readAddress } from './moment.ts'
import { outside, type Shared } from './outside/index.ts'

declare global {
  interface Window {
    /** For `pnpm moments`: `stands` once the moment is there. `missing`: what the app asked and nobody here knows. */
    bench: {
      stands: boolean
      wrong: string[]
      missing: string[]
      hasIt: boolean
      onlyShape: boolean
      shares?: Shared
    }
  }
}
const is = new URLSearchParams(location.search).get('is') ?? 'window',
  here = location.href,
  address = readAddress(location.hash)
window.bench = { stands: false, wrong: [], missing: [], hasIt: true, onlyShape: false }
addEventListener('error', ({ message }) => window.bench.wrong.push(message))
addEventListener('unhandledrejection', ({ reason }) => window.bench.wrong.push(String(reason?.message ?? reason)))

const moment = (await everyMoment())[address.name]
window.bench.hasIt = !address.name || Boolean(moment)
// What's on the page behind it is a matter of its own moments.
window.bench.onlyShape = Boolean(moment?.notch && !moment.window)

const LOOKS_EVERY_MS = 20
/** The notch's page is the one that has the engine, as in the app, and it's there first. */
async function theNotch() {
  for (;;) {
    const notch = window.parent.document.querySelector<HTMLIFrameElement>('iframe.notch')?.contentWindow
    if (notch?.kakite && notch.bench.shares) return notch
    await new Promise((later) => {
      setTimeout(later, LOOKS_EVERY_MS)
    })
  }
}
const notch = is === 'window' ? await theNotch() : undefined
// In the app the notch's page opens this one. That's how it finds the engine.
if (notch) window.opener = notch
// On the screen it lies below the notch and a little to the right. In the app every window knows that about itself.
const frame = window.frameElement as HTMLElement | null
if (frame)
  for (const [side, at] of Object.entries({ screenX: frame.offsetLeft, screenY: frame.offsetTop }))
    Object.defineProperty(window, side, { configurable: true, value: at })
if (is === 'app') {
  const { showApp } = await import('./app.tsx')
  document.documentElement.dataset.theme = address.light
  showApp(moment!.behind!)
  window.bench.stands = true
  // Nothing of Kakite runs in somebody else's app.
  await new Promise(() => {})
}
const { it, isQuiet, shares } = outside(is, address, moment?.facts ?? {}, notch?.bench.shares)
window.bench.shares = shares
// The app reads where it is from its address. When a file is saved, this page has to come up again, and not that address.
history.replaceState(null, '', moment?.path ?? `/${address.place}`)
import.meta.hot?.on('vite:beforeFullReload', () => history.replaceState(null, '', here))

if (is === 'notch') {
  document.documentElement.dataset.theme = 'dark'
  document.documentElement.dataset.over = ''
  await import('../over.tsx')
} else if (is === 'window') {
  // They're in it, so what they sign is for what stands there.
  if (moment?.window) shares.tell('inKakite', true)
  await import('../window.tsx')
} else await import('./web.tsx')
await isQuiet()
const plays = is === 'notch' ? [moment?.notch] : is === 'window' ? [moment?.window] : [moment?.window, moment?.notch]
try {
  for (const play of plays) await play?.(it)
} catch (error) {
  window.bench.wrong.push(String(error instanceof Error ? error.message : error))
}
await isQuiet()
window.bench.stands = true
