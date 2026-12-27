// Whether it's all running, as our server last said. Asked when a page opens and right after something failed,
// so that nobody blames their own signing.
import { onTrouble } from './ask'
import { type Failure, type Running, runningNow } from './contract'

type Listener = () => void

const PATIENCE_MS = 8_000
const NOT_BEFORE_MS = 10_000
const LOOK_AGAIN_MS = 60_000
/** Our server hears of it from the same answer we do. */
const AFTER_TROUBLE_MS = 400
/** These are about this one turn or this one person, and say so themselves. */
const NOT_OURS = new Set<Failure>(['not-allowed', 'bad-video', 'too-long', 'clip-gone', 'your-day-used'])

let now: Running | undefined
let lookedAt = Number.NEGATIVE_INFINITY
const listeners = new Set<Listener>()

const isAllUp = () => !now || Object.values(now).every((part) => part === 'up')

async function look(base: string) {
  if (!navigator.onLine || performance.now() - lookedAt < NOT_BEFORE_MS) return
  lookedAt = performance.now()
  const answer = await fetch(`${base}/api/status`, { signal: AbortSignal.timeout(PATIENCE_MS) })
    .then(async (response) => runningNow.safeParse(await response.json()).data)
    .catch(() => undefined)
  // The connection went meanwhile. That has its own line.
  if (!answer && !navigator.onLine) return
  now = answer ? { ...answer, server: 'up' } : { signing: 'down', writing: 'down', server: 'down' }
  for (const tell of listeners) tell()
}

export const runningStore = {
  get: () => now,
  subscribe: (listener: Listener) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}

/** Keeps an eye on it while a page is open. It only asks again by itself while something is down. */
export function watchRunning(base = '') {
  const again = () => void (document.visibilityState === 'visible' && look(base))
  const stopHearing = onTrouble((why) => {
    if (!NOT_OURS.has(why)) setTimeout(again, AFTER_TROUBLE_MS)
  })
  const timer = setInterval(() => isAllUp() || again(), LOOK_AGAIN_MS)
  document.addEventListener('visibilitychange', again)
  again()
  return () => {
    stopHearing()
    clearInterval(timer)
    document.removeEventListener('visibilitychange', again)
  }
}
