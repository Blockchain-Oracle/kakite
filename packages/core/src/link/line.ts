// One page's line to a talk by link. It comes back by itself, and it notices when it died without a word.
import { asFault, type Fault } from '../faults.ts'
import { readAs } from '../phone/says.ts'
import { LINK, ROOM } from './numbers.ts'
import {
  HUNG_UP,
  RoomSays,
  TALK_PATH,
  type ComesIn,
  type From,
  type FromGuest,
  type FromHost,
  type FromOther,
  type ToRoom,
} from './says.ts'

export type LineIs =
  | 'opening'
  | 'on'
  | /** It broke, and is tried again. */ 'lost'
  | /** Another page of theirs has it now. */ 'elsewhere'
  | 'over'
  | 'full'
  | /** They may not. */ 'no'
type Options = {
  open: () => Promise<{ address: string; comes: ComesIn }>
  heard: (it: RoomSays) => void
  is: (now: LineIs, why?: Fault) => void
}
export type TalkLine = ReturnType<typeof openTalkLine>
const ALIVE = JSON.stringify({ alive: true } satisfies ToRoom)
/** After these nobody tries again. */
const ENDS: Record<number, LineIs> = {
  [HUNG_UP.anotherCame]: 'elsewhere',
  [HUNG_UP.over]: 'over',
  [HUNG_UP.full]: 'full',
  [HUNG_UP.noPass]: 'no',
}

export function openTalkLine({ open, heard, is }: Options) {
  let state: LineIs = 'opening',
    isOver = false,
    tries = 0,
    line: WebSocket | undefined,
    again: ReturnType<typeof setTimeout> | undefined,
    round = 0,
    heardAt = 0
  const set = (next: LineIs, why?: Fault) => {
    if (next === state && !why) return
    state = next
    is(next, why)
  }
  const later = () => {
    clearTimeout(again)
    again = setTimeout(call, Math.min(LINK.againMostMs, LINK.againMs * 2 ** tries++) * (0.5 + Math.random() / 2))
  }
  const send = (words: string) => {
    if (state !== 'on' || line?.readyState !== WebSocket.OPEN) return false
    line.send(words)
    return true
  }

  async function call() {
    clearTimeout(again)
    const mine = ++round,
      isMine = () => mine === round && !isOver
    let way: Awaited<ReturnType<Options['open']>>
    try {
      way = await open()
    } catch (error) {
      if (!isMine()) return
      const why = asFault(error)
      set('lost', why)
      return why.again ? later() : undefined
    }
    if (!isMine()) return
    const its = (line = new WebSocket(`${way.address}${TALK_PATH}`)),
      late = setTimeout(() => its.close(), LINK.answersWithinMs)
    its.addEventListener('open', () => its.send(JSON.stringify(way.comes)))
    its.addEventListener('message', ({ data }) => {
      const said = readAs(RoomSays, data)
      if (!isMine() || !said) return
      heardAt = performance.now()
      if ('alive' in said) return
      // The first word of it says that they know who we are.
      if (state !== 'on') {
        clearTimeout(late)
        tries = 0
        set('on')
      }
      heard(said)
    })
    its.addEventListener('close', ({ code }) => {
      clearTimeout(late)
      if (!isMine()) return
      const end = ENDS[code]
      if (end) return set(end)
      set(state === 'opening' ? 'opening' : 'lost')
      later()
    })
  }
  const drop = () => {
    if (state !== 'on') return
    round += 1
    line?.close()
    set('lost')
    later()
  }
  const beat = setInterval(() => {
    if (state !== 'on') return
    if (performance.now() - heardAt > ROOM.deadAfterMs) drop()
    else send(ALIVE)
  }, ROOM.aliveEveryMs)
  const online = () => {
    if (state === 'on' || state === 'elsewhere' || state === 'over') return
    tries = 0
    void call()
  }
  // Nobody waits twenty seconds when the browser knows it already.
  addEventListener('offline', drop)
  addEventListener('online', online)
  void call()
  return {
    get is() {
      return state
    },
    /** `false`: it can't go right now, and nobody keeps it. */
    say: (to: From | 'all', says: FromGuest | FromHost | FromOther) => send(JSON.stringify({ to, says })),
    ask: (what: ToRoom) => send(JSON.stringify(what)),
    /** Here after all, or once more. */
    again() {
      tries = 0
      if (state !== 'on') {
        set('opening')
        void call()
      }
    },
    close() {
      isOver = true
      clearTimeout(again)
      clearInterval(beat)
      removeEventListener('offline', drop)
      removeEventListener('online', online)
      line?.close()
    },
  }
}
