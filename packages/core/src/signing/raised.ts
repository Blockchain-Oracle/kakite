// A hand held up, like in a classroom: "I want to say something". Everything is measured in heights of the picture, across as well as up.
import { RAISED } from './numbers.ts'
import type { Point } from './watching.ts'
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
