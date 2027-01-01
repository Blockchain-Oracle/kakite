// What a page knows by itself: whether there's internet, whether they type in it, and on the web whether anybody sits here. Another app or another tab is never looked at from here.
import type { Facts } from '@kakite/core/now/now'
import { device } from '../device.ts'
import type { Engine } from '../engine.ts'

/** They stopped for a moment, and the sentence goes on. */
const TYPES_ON_MS = 1_500,
  /** Somebody who pressed or moved something a minute ago still sits here. */ THERE_MS = 60_000
const isText = (one: EventTarget | null) =>
  one instanceof Element && one.matches('input, textarea, [contenteditable]:not([contenteditable=false])')

/** A fact that's only true for so long after the last time. */
function goesAway(ms: number, tells: (is: boolean) => void) {
  let later: ReturnType<typeof setTimeout> | undefined
  return {
    again() {
      if (later === undefined) tells(true)
      clearTimeout(later)
      later = setTimeout(() => {
        later = undefined
        tells(false)
      }, ms)
    },
    stop: () => clearTimeout(later),
  }
}
/** In each page of Kakite. On the Mac there are two, and the Mac itself says who sits there. */
export function sensesPage(engine: Engine, page: Document) {
  const put = (news: Partial<Facts>) => engine.first.put(news),
    gone = new AbortController(),
    { signal } = gone,
    window = page.defaultView!,
    isWeb = device().app === 'web',
    types = goesAway(TYPES_ON_MS, (typing) => put({ typing })),
    there = goesAway(THERE_MS, (is) => put({ there: is })),
    line = () => put({ online: window.navigator.onLine })
  window.addEventListener('online', line, { signal })
  window.addEventListener('offline', line, { signal })
  line()
  page.addEventListener('input', ({ target }) => isText(target) && types.again(), { signal, capture: true })
  if (isWeb) {
    // A tab can't know what other apps do, and nothing that's decided here leans on it. What it makes up itself is never shown to others by itself.
    put({ sounds: [], shared: false })
    for (const one of ['pointerdown', 'pointermove', 'keydown'] as const)
      page.addEventListener(one, there.again, { signal, capture: true, passive: true })
  }
  return () => {
    gone.abort()
    types.stop()
    there.stop()
    put({ typing: false })
  }
}
