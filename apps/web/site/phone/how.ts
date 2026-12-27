import { useSyncExternalStore } from 'react'

/**
 * How this browser puts a page on the home screen. `asks` opens the phone's own question; `safari`, `share` and `menu` are
 * buttons people press themselves; `elsewhere` can't, because the page is open inside another app.
 */
export type How = 'asks' | 'safari' | 'share' | 'menu' | 'elsewhere'
type Question = Event & { prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }> }

/** The browser's own question, held back until someone presses our key. Without it, this browser can't, or it's there already. */
let question: Question | undefined
let isThere = false
const listeners = new Set<() => void>()
const set = (next: Question | undefined) => {
  question = next
  for (const listener of listeners) listener()
}

if (typeof window !== 'undefined') {
  // Listened for at once: it can come before the page is drawn.
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    set(event as Question)
  })
  addEventListener('appinstalled', () => {
    isThere = true
    set(undefined)
  })
}

/** From this version Safari keeps Share behind three dots, and "Add to Home Screen" behind "View More" (walked on iOS 26.5). */
const DOTS_SINCE = 26

export function howNow(): How | undefined {
  const { userAgent: agent, maxTouchPoints } = navigator
  if (isThere || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone) return undefined
  const isMac = agent.includes('Macintosh') && maxTouchPoints < 2
  // A Mac has its own app.
  if (isMac) return undefined
  if (question) return 'asks'
  const isIphone = /iPhone|iPod/.test(agent)
  if (isIphone || /iPad|Macintosh/.test(agent)) {
    if (!agent.includes('Safari/')) return 'elsewhere'
    return isIphone && Number(/Version\/(\d+)/.exec(agent)?.[1]) >= DOTS_SINCE ? 'safari' : 'share'
  }
  if (!agent.includes('Android')) return undefined
  return agent.includes('; wv)') ? 'elsewhere' : agent.includes('Firefox/') ? 'menu' : undefined
}

const listen = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
const unknown = () => undefined
export const useHow = () => useSyncExternalStore(listen, howNow, unknown)

/** Puts the phone's own question. It can only be put once; if they say no, the browser decides when it may come again. */
export async function ask() {
  const asked = question
  if (!asked) return false
  const { outcome } = await asked.prompt()
  set(undefined)
  return outcome === 'accepted'
}

/** The page's own worker takes what's shared to the app and keeps the pages. Not while developing, where it would hold old ones. */
export async function startWorker() {
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
  await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
  const { active } = await navigator.serviceWorker.ready
  active?.postMessage({ keep: location.pathname })
}
