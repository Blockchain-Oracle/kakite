// A hand held up, like in a classroom: "I want to say something". Everything is measured in heights of the picture, across as well as up.
import { RAISED } from './numbers.ts'
import { areUp, type Look, type Point } from './watching.ts'
import { openHand } from './wave.ts'

/** Where their face is in the picture that's looked at, and how wide it is. */
export type FaceThere = { x: number; y: number; width: number }

/** Ask it after every look. `isHigh`: one open hand is over their head right now. `since`: only once, when it has stood still there for a moment. */
export function watchForRaised() {
  let since: number | undefined,
    seenAt = 0,
    before: Point | undefined
  return (hands: Point[][], face: FaceThere, now: number): { isHigh: boolean; since?: number } => {
    const up = hands.flatMap((points) => {
      const hand = openHand(points)
      return hand &&
        hand.tip.y < face.y - face.width * RAISED.headTop &&
        Math.abs(hand.wrist.x - face.x) < face.width * RAISED.reach &&
        hand.wrist.y - hand.tip.y > hand.long * RAISED.upright
        ? [hand.tip]
        : []
    })
    const [tip, ...others] = up,
      isHigh = tip && !others.length && hands.length === 1
    if (!isHigh) {
      if (now - seenAt > RAISED.missedMs) since = before = undefined
      return { isHigh: false }
    }
    const isStill = before && Math.hypot(tip.x - before.x, tip.y - before.y) < face.width * RAISED.still
    seenAt = now
    if (!isStill) {
      since = now
      before = tip
      return { isHigh }
    }
    if (since === undefined || now - since < RAISED.forMs) return { isHigh }
    const from = since
    since = before = undefined
    return { isHigh, since: from }
  }
}

type InTurn = {
  /** What a raised hand does right now. Nothing, when it means nothing. */ means: () => (() => void) | undefined
  /** Your face in what's looked at, and how wide that is for its height. */
  you: () => (FaceThere & { shape: number }) | undefined
  isSigning: (since: number) => boolean
  /** The hand is up, and it isn't a sign. */ up: () => void
  /** It's down again. `since`: it went on into signing then. */ down: (since?: number) => void
}
/** The same in the middle of a turn: says whether this look belongs to a raised hand, and then nothing in it is a sign. */
export function raisedInTurn({ means, you, isSigning, up, down }: InTurn) {
  const raises = watchForRaised()
  /** They were last seen holding a hand up then, and it's no sign until it has come down. */
  let raisedAt: number | undefined
  return ({ hands, at }: Pick<Look, 'hands' | 'at'>) => {
    const does = means(),
      face = you()
    if (raisedAt !== undefined && (!areUp(hands) || !face)) {
      raisedAt = undefined
      down()
      return false
    }
    if (!face || (!does && raisedAt === undefined)) return false
    const its = raises(
      hands.map((points) => points.map(({ x, y }) => ({ x: x * face.shape, y }))),
      face,
      at,
    )
    if (raisedAt !== undefined) {
      if (its.isHigh) raisedAt = at
      if (at - raisedAt < RAISED.leavesMs) return true
      // It isn't up there any more, and it isn't down either. So they're signing, since it left.
      raisedAt = undefined
      down(at - RAISED.leavesMs)
      return false
    }
    if (!does || its.since === undefined || isSigning(its.since)) return false
    raisedAt = at
    up()
    does()
    return true
  }
}
