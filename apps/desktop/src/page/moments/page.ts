// One real page of Kakite, with everything outside of it pretended: the Mac, the server, the camera, the microphone, the clock.
// The outside has to stand before a line of the app runs, so the app itself is only fetched at the end.
import { everyMoment, readAddress } from './moment.ts'
import { outside } from './outside/index.ts'

declare global {
  interface Window {
    /** For `pnpm moments`: `stands` once the moment is there. `missing`: what the app asked and nobody here knows. */
    bench: { stands: boolean; wrong: string[]; missing: string[]; hasIt: boolean; onlyShape: boolean }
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
const { it, isQuiet } = outside(is, address, moment?.facts ?? {})
// The app reads where it is from its address. When a file is saved, this page has to come up again, and not that address.
history.replaceState(null, '', moment?.path ?? `/${address.place}`)
import.meta.hot?.on('vite:beforeFullReload', () => history.replaceState(null, '', here))

if (is === 'notch') {
  document.documentElement.dataset.theme = 'dark'
  document.documentElement.dataset.over = ''
  await import('../over.tsx')
} else if (is === 'window') {
  // Nothing opened this one, so it stands on an engine of its own.
  const [{ thisIs }, { thisMac }, { makesEngine }] = await Promise.all([
    import('@kakite/ui/engine/device'),
    import('../bridge.ts'),
    import('../one-engine.tsx'),
  ])
  thisIs(thisMac)
  makesEngine()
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
