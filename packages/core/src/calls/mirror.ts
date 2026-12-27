// On a Mac the call lives in the panel, under the camera, where signing is. The window shows the same call, and what's
// pressed there is done here. Both are our own pages, so they talk to each other straight.
import type { Way } from '../constants/calls'
import { type CallDesk, type CallNow, NO_CALL } from './desk'

const NAME = 'kakite-call'
/** Often enough for a line that moves with a voice. */
const LEVEL_EVERY_MS = 90

export type CallOrder =
  | { do: 'start'; way: Way }
  | { do: 'sign'; isOn: boolean }
  | { do: 'hear'; isOn: boolean }
  | { do: 'end' }
  | { do: 'close' }
  | { do: 'write-again' }
  | { do: 'keep' }

type Said = { is: 'anyone' } | { is: 'gone' } | { is: 'now'; now: CallNow } | { is: 'level'; level?: number } | { is: 'order'; order: CallOrder }

const isGoing = ({ step }: CallNow) => step !== 'rest' && step !== 'over'

/** In the panel: shows the call to whoever is looking, and does what they press. */
export function showCall(desk: CallDesk, onOrder: (order: CallOrder) => void) {
  const channel = new BroadcastChannel(NAME)
  const say = (said: Said) => channel.postMessage(said)
  /** Somebody may be reading its notes in the window, so it isn't put away under their eyes. */
  let isWatched = false
  // The film of her stays here: a page can't hand a live picture to another.
  const show = () => say({ is: 'now', now: { ...desk.get(), film: undefined } })
  channel.addEventListener('message', ({ data }: MessageEvent<Said>) => {
    if (data.is === 'gone') isWatched = false
    if (data.is === 'anyone') {
      isWatched = true
      show()
    }
    if (data.is === 'order') onOrder(data.order)
  })
  const stop = desk.subscribe(show)
  const levels = setInterval(() => {
    if (desk.get().step === 'on') say({ is: 'level', level: desk.level() })
  }, LEVEL_EVERY_MS)
  show()
  return {
    isWatched: () => isWatched,
    stop: () => {
      stop()
      clearInterval(levels)
      channel.close()
    },
  }
}

/** In the window: the panel's call, as it is this moment. */
export function followCall() {
  const channel = new BroadcastChannel(NAME)
  const listeners = new Set<() => void>()
  let now = NO_CALL
  let level: number | undefined
  const say = (said: Said) => channel.postMessage(said)
  channel.addEventListener('message', ({ data }: MessageEvent<Said>) => {
    if (data.is === 'level') level = data.level
    if (data.is !== 'now') return
    now = data.now
    if (!isGoing(now)) level = undefined
    for (const listener of listeners) listener()
  })
  say({ is: 'anyone' })
  const gone = () => say({ is: 'gone' })
  addEventListener('pagehide', gone)
  return {
    get: () => now,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    level: () => level,
    order: (order: CallOrder) => say({ is: 'order', order }),
    leave: () => {
      gone()
      removeEventListener('pagehide', gone)
      channel.close()
    },
  }
}
