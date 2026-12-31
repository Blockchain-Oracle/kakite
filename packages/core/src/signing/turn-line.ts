// The line of one turn: called when hands come up, called again when it breaks, and given back when nobody signs. Everything is on film too, so nothing waits for it.
import type { Fault, FaultCode } from '../faults.ts'
import { openLine, type Line } from './line.ts'
import { IN_A_TALK, SECONDS_AHEAD } from './numbers.ts'
import type { Sent } from './sent.ts'

const OUT_OF_HOURS: FaultCode[] = ['your-day-used', 'hours-used', 'stopped']
const TRY_LINE_AGAIN_MS = 4_000,
  MOST_LINE_TRIES = 4

type Options = Pick<Parameters<typeof openLine>[0], 'server' | 'signer' | 'slow'> & {
  sent: Sent
  /** How long the place is kept when it's closed, because the answer will be signed. */
  staysFor: () => number
  /** A desk camera stays on while nobody signs. In a talk it's never given up. */
  isAt: 'once' | 'desk' | 'talk'
  isOver: () => boolean
  /** Both live places are taken by other people. */
  busy: (is: boolean) => void
  /** Only so many seconds are left. */
  lastMinute: (is: boolean) => void
  /** There won't be any more today. */
  ends: (why?: Fault) => void
}
export function newTurnLine({ sent, staysFor, isAt, isOver, busy, lastMinute, ends, ...opens }: Options) {
  let line: Line | undefined,
    tries = 0,
    calls = 0,
    isCalled = false,
    again: ReturnType<typeof setTimeout> | undefined
  const open = () => {
    tries++
    if (calls++) sent.again()
    line = openLine({
      ...opens,
      sent,
      isAnswered: staysFor() > 0,
      ready: () => {
        tries = 0
        busy(false)
      },
      left: (seconds) => {
        lastMinute(seconds < SECONDS_AHEAD)
        if (seconds < 1) ends()
      },
      lost: (why) => {
        line = undefined
        if (isOver()) return
        // For the film too. Going on would only waste what they sign.
        if (OUT_OF_HOURS.includes(why.code)) return ends(why)
        if (why.code === 'places-taken') busy(true)
        // Already on film. A retry while idle would have neither hands
        // nor a sentence to read. The next sign opens a fresh line.
        if (isAt === 'desk') return
        if (tries >= MOST_LINE_TRIES) {
          if (isAt === 'once') return
          tries = 0
          again = setTimeout(open, IN_A_TALK.lineAgainMs)
          return
        }
        again = setTimeout(open, TRY_LINE_AGAIN_MS)
      },
    })
  }
  return {
    get now() {
      return line
    },
    call() {
      if (isCalled) return
      isCalled = true
      open()
    },
    /** Somebody else may have the place. The next sign calls again. */
    rests() {
      clearTimeout(again)
      line?.close(staysFor())
      line = undefined
      isCalled = false
      tries = calls = 0
      sent.again()
    },
    stopsTrying: () => clearTimeout(again),
    close: (staysMs = staysFor()) => line?.close(staysMs),
  }
}
