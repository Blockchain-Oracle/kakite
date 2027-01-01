// What a turn of signing looks like from outside: how far it is, and what somebody said.
import type { Fault } from '../faults.ts'
import type { Signer } from '../ways.ts'
import type { Clip } from './film.ts'
import type { LineServer } from './place.ts'
import type { Seen } from './seen.ts'
import type { Help, Side } from './watching.ts'

export type Phase =
  /** The camera is coming on. */
  | 'opening'
  | 'watching'
  | 'reading'
  | 'read'
  /** It was looked at, and there was no signing in it. */
  | 'nothing'
  /** They stopped it. It can be taken back for a few seconds. */
  | 'stopped'
  /** The line didn't bring all of it. The rest is on film: see `rest`. */
  | 'film'
  /** It never started. */
  | 'failed'
export type TurnNow = {
  phase: Phase
  /** What's been read so far, in the order it was signed. */
  words: string
  /** What's sent, as it's sent. When the camera is off it keeps the last picture. With two people it's all the camera sees. */
  picture?: Seen
  /** The same, for somebody who sees them from somewhere else. It's cut, so nobody beside them is in it. */
  track?: MediaStreamTrack | undefined
  help?: Help | 'two'
  /** Somebody else came into the picture. It knows which one is you, and reads nobody else. */
  withOthers: boolean
  /** Only established locally after a usable person and light were both seen. */
  framed?: boolean
  /** Hands are up right now. */
  signing: boolean
  /** They've begun, and it isn't clear yet that they've finished: hands that went down may come up again. */
  begun: boolean
  /** It isn't looking for hands, or not yet, so they say themselves when they've finished. */
  blind: boolean
  /** Both live places are taken by other people. */
  busy: boolean
  /** The internet holds the picture back. */
  weak: boolean
  /** Only so many seconds are left, and then it has to be read. */
  lastMinute: boolean
  /** They picked their phone, and it isn't there. This is another camera. */
  instead: boolean
  fault?: Fault
}

/** At the beginning of every turn. */
export const USUAL = {
  withOthers: false,
  framed: false,
  signing: false,
  begun: false,
  blind: false,
  busy: false,
  weak: false,
  lastMinute: false,
  instead: false,
}

/** One thing somebody said: from their hands coming up until they came down. */
export type Said = {
  /** When their hands went up for it, and when they came down. */ from: number
  to: number
  /** Nothing, when the line didn't bring all of it. Then `rest` has it. */ words: Promise<string | undefined>
  film: () => Promise<Clip>
  rest: () => Promise<(string | Clip)[]>
  moves: readonly number[]
}

/**
 * Nothing happens until `begin`. `hand` is the one they sign with. `waits` when they may not sign at all: there are only two live places for
 * everybody, so none is taken before their hands come up. What they sign until it's there is played to it a little later.
 * `staysFor`: how long the place is kept when the words are there, because the answer will be signed. `isWatching`: they're looking at the signer, so
 * nobody minds how long their hands stay down.
 * `page`: where it's seen. Nobody is filmed by a page they can't see. `uses`: called when the camera goes on, and what comes back when it's off.
 * `raised`: one hand held up over their head. Nothing, when that means nothing right now.
 * `each`: a talk or the desk. `starting` fixes the destination of this sentence. The camera stays on when the hands come down, what they said is handed over, and the next thing can begin right away.
 */
export type TurnOptions = {
  server: LineServer
  signer: Signer
  camera?: string | undefined
  hand?: Side | undefined
  page?: Document
  uses?: () => () => void
  waits?: boolean
  firstVisit?: boolean
  atDesk?: boolean
  staysFor?: () => number
  isWatching?: () => boolean
  starting?: () => void | Promise<boolean>
  each?: ((said: Said, cancelled: boolean) => void) | undefined
  raised?: () => (() => void) | undefined
}
