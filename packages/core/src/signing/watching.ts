// What your hands say about the signing itself: when it starts, the small stop between two sentences, and when you've finished.
// It only counts and compares. It never knows what was signed.
import {
  CAME_UP_WITHIN_MS,
  HANDS_DOWN,
  HANDS_VANISHED,
  HELP_AFTER_MS,
  NOBODY_THERE_MS,
  SHORTEST_SIGNING_MS,
  SMALL_PAUSE,
} from './numbers.ts'

/** 0 to 1 across the picture, from the top left. */
export type Point = { x: number; y: number }
export type Side = 'left' | 'right'
/** One look at the picture: 21 points for each hand that was found, and whose left or right it is. */
export type Look = { at: number; hands: Point[][]; whose?: Side[]; dark: boolean; covered?: boolean }
/** `close`: you're so near that your hands don't fit in the picture. */
export type Help = 'no-hands' | 'dark' | 'covered' | 'close'
/** `nothing`: it had started, and it was only a hand that passed by. */
export type Happens = 'starts' | 'pauses' | 'goes on' | 'ends' | 'nothing' | 'nobody'
export type Seen = {
  happens?: Happens
  /** When that really was. It's noticed a little later. */ since?: number
  help?: Help
  /** How fast the hands move, in heights of the picture a second. */ moved: number
  up: boolean
}

const WRIST = 0,
  MIDDLE_TIP = 12
/** The wrist and the five fingertips say enough about how a hand moves. */
const MOVES = [WRIST, 4, 8, MIDDLE_TIP, 16, 20]
/** Two finds this near each other, in heights of the picture, are the same hand a moment later. */
const SAME_HAND = 0.35
/** A little of what came before: one blurred picture isn't a movement, and one still one isn't a pause. */
const UPS_TO_START = 2

const highest = (hand: Point[]) => Math.min(hand[WRIST]?.y ?? 1, hand[MIDDLE_TIP]?.y ?? 1)
/** Hands high enough to be signing. */
export const areUp = (hands: Point[][]) => Math.min(1, ...hands.map(highest)) < HANDS_DOWN.below
const apart = (a?: Point, b?: Point) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0)
const moveOf = (now: Point[], before: Point[]) =>
  MOVES.reduce((sum, i) => sum + apart(now[i], before[i]), 0) / MOVES.length

function speed(now: Look, before: Look | undefined) {
  if (!before || now.at <= before.at) return 0
  const moves = now.hands.flatMap((hand) => {
    const near = Math.min(
      ...before.hands.filter((one) => apart(hand[WRIST], one[WRIST]) < SAME_HAND).map((one) => moveOf(hand, one)),
    )
    return Number.isFinite(near) ? near : []
  })
  return (Math.max(0, ...moves) / (now.at - before.at)) * 1_000
}

export function watchSigning(startedAt: number) {
  let before: Look | undefined,
    ups = 0,
    down: number | undefined
  /** The time hands first came up, and last were. */
  let signing:
    | {
        from: number
        lastUp: number
        height: number
        sentence: number
        stillSince: number | undefined
        paused: boolean
      }
    | undefined

  const look = (now: Look): Seen => {
    const height = Math.min(1, ...now.hands.map(highest)),
      up = areUp(now.hands)
    const moved = speed(now, before)
    before = now
    ups = up ? ups + 1 : 0
    if (!up) down = now.at

    if (!signing) {
      if (ups >= UPS_TO_START) {
        signing = { from: now.at, lastUp: now.at, height, sentence: now.at, stillSince: undefined, paused: false }
        // The hands came up somewhere after the last look without them. A first sign like "don't" is over in a third of a second, and it turns everything round.
        return {
          happens: 'starts',
          ...(down !== undefined && { since: Math.max(down, now.at - CAME_UP_WITHIN_MS) }),
          moved,
          up,
        }
      }
      const waited = now.at - startedAt
      if (up || waited < HELP_AFTER_MS) return { moved, up }
      return {
        ...(waited >= NOBODY_THERE_MS && { happens: 'nobody' }),
        help: now.covered ? 'covered' : now.dark ? 'dark' : 'no-hands',
        moved,
        up,
      }
    }

    if (up) {
      signing.lastUp = now.at
      signing.height = height
    }
    signing.stillSince = up && moved < SMALL_PAUSE.still ? (signing.stillSince ?? now.at) : undefined
    const away = now.at - signing.lastUp
    const lowered = now.hands.length > 0 || signing.height > HANDS_VANISHED.above
    if (away >= (lowered ? HANDS_DOWN.forMs : HANDS_VANISHED.forMs)) {
      const since = signing.lastUp,
        long = since - signing.from
      signing = undefined
      startedAt = now.at
      return { happens: long < SHORTEST_SIGNING_MS ? 'nothing' : 'ends', since, moved, up }
    }
    if (signing.paused && up && moved >= SMALL_PAUSE.still) {
      signing.paused = false
      signing.sentence = now.at
      signing.stillSince = undefined
      return { happens: 'goes on', moved, up }
    }
    const still = signing.stillSince !== undefined && now.at - signing.stillSince >= SMALL_PAUSE.forMs
    if (!signing.paused && still && now.at - signing.sentence >= SMALL_PAUSE.afterMs) {
      signing.paused = true
      return { happens: 'pauses', since: signing.stillSince!, moved, up }
    }
    return { moved, up }
  }
  return look
}
