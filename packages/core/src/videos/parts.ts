// Where to cut a long film. Always while the hands rest, so no sentence is cut in half.
import { LOOKS_PER_SECOND, PART_EDGE_S, PART_S, QUIET_S, REST_S, RESTING } from '../constants/videos.ts'

/** In seconds from the start of the film. */
export type Stretch = { from: number; to: number }

type Next = { part?: Stretch; /** Everything before this many looks is settled. */ upTo: number }

const looks = (seconds: number) => Math.round(seconds * LOOKS_PER_SECOND)
const seconds = (look: number) => look / LOOKS_PER_SECOND

/**
 * The next part after `from`, once enough of the film has been looked at to know where it ends.
 * `hands` is how high the hands were at each look, 0 to 99. Nothing yet means: look further first.
 */
export function nextPart(hands: readonly number[], from: number, isAll: boolean): Next | undefined {
  const isUp = (at: number) => (hands[at] ?? 0) > RESTING
  // Only a hand that stays up is signing. One look alone is somebody scratching their nose.
  const isSigning = (at: number) => isUp(at) && (isUp(at + 1) || isUp(at + 2))
  let start = from
  while (start < hands.length && !isSigning(start)) start++
  if (start >= hands.length) return isAll ? { upTo: hands.length } : start - from > looks(QUIET_S) ? { upTo: start - looks(PART_EDGE_S.before) - 2 } : undefined

  let [bestAt, bestRest, lastUp] = [-1, 0, start]
  const end = Math.min(hands.length, start + looks(PART_S.most))
  // The rest before this part may have begun in the last one. All of it helps.
  let resting = from
  while (resting > 0 && !isUp(resting - 1)) resting--
  const cut = (at: number): Next => ({
    part: { from: Math.max(seconds(resting), seconds(start) - PART_EDGE_S.before), to: Math.min(seconds(at), seconds(lastUp + 1) + PART_EDGE_S.after) },
    upTo: at,
  })
  for (let at = start; at < end; at++) {
    if (isUp(at)) {
      lastUp = at
      continue
    }
    let rested = at
    while (rested < hands.length && !isUp(rested) && rested - at < looks(QUIET_S)) rested++
    const rest = rested - at
    if (rested >= hands.length && !isAll) return undefined // It may go on resting.
    if (rest >= looks(QUIET_S) || rested >= hands.length) return cut(rested)
    const middle = at + Math.ceil(rest / 2)
    if (rest >= looks(REST_S) && middle - start >= looks(PART_S.good)) return cut(middle)
    if (rest >= bestRest && middle - start >= looks(PART_S.least)) [bestAt, bestRest] = [middle, rest]
    at = rested - 1
  }
  if (end < start + looks(PART_S.most)) return isAll ? cut(end) : undefined
  if (bestAt < 0) bestAt = lowest(hands, start + looks(PART_S.good), end)
  lastUp = bestAt
  return cut(bestAt)
}

/** One line's own stretch of film, with the rest around it but none of its neighbours' signing. */
export function stretchOf(hands: readonly number[], line: Stretch): Stretch {
  const isUp = (at: number) => (hands[at] ?? 0) > RESTING
  const [first, last] = [Math.floor(looks(line.from)), Math.ceil(looks(line.to))]
  let [from, to] = [first, last]
  while (from > 0 && from > first - looks(PART_EDGE_S.before) && !isUp(from - 1)) from--
  while (to > first + 1 && !isUp(to - 1)) to-- // A line is shown for longer than it was signed.
  return { from: Math.min(seconds(from), line.from), to: seconds(to) + PART_EDGE_S.after }
}

/** No rest anywhere: the moment the hands are lowest does least harm. */
function lowest(hands: readonly number[], from: number, to: number) {
  let at = to - 1
  for (let look = from; look < to; look++) if ((hands[look] ?? 99) < (hands[at] ?? 99)) at = look
  return at
}
