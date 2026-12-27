// Looks along a film for hands, on this device. It decides what is worth sending, and draws the line under the film.
import { LOOKS_PER_SECOND, LOOK_AT_SIDE, RESTING } from '../constants/videos'
import { handsIn, letFilmFinderGo } from '../signing/hands'
import { openInput } from '../signing/passage'
import type { Point } from '../signing/watch'

const [WRIST, KNUCKLE] = [0, 9]
/** Moved less than this share of its own length since the last look: holding still. */
const STILL = 0.35
/** Hands folded in a lap or at the belly are still seen. Still, and lower than this, they are resting. */
const LAP = 45
/** Without a hand finder all of it counts as signing. */
const UNKNOWN = 50

type Hand = { x: number; y: number; long: number }

const handOf = (points: Point[]): Hand => {
  const [wrist = { x: 0, y: 1 }, knuckle = wrist] = [points[WRIST], points[KNUCKLE]]
  return { x: (wrist.x + knuckle.x) / 2, y: (wrist.y + knuckle.y) / 2, long: Math.hypot(wrist.x - knuckle.x, wrist.y - knuckle.y) || 1 }
}
const between = (one: Hand, other: Hand) => Math.hypot(one.x - other.x, one.y - other.y)

/** How high the busiest hand is, 0 to 99. Hands that hang, lie still or can't be seen are 0. */
function heightOf(hands: Hand[], before: Hand[]) {
  const heights = hands.map((hand) => {
    const height = Math.round(Math.min(99, Math.max(0, (1 - hand.y) * 99)))
    const moved = Math.min(...before.map((old) => between(hand, old)), Infinity) / hand.long
    return height < LAP && moved < STILL ? 0 : height
  })
  const highest = Math.max(0, ...heights)
  return highest > RESTING ? highest : 0
}

/** One height for each look, from look number `from` up to `to` seconds, as fast as this device can go. */
export async function* lookAlong(film: Blob, from: number, to: number, signal: AbortSignal): AsyncGenerator<number> {
  const { CanvasSink } = await import('mediabunny')
  const { input, track } = await openInput(film)
  try {
    const [start, wide, high] = await Promise.all([track.getFirstTimestamp(), track.getDisplayWidth(), track.getDisplayHeight()])
    const scale = Math.min(1, LOOK_AT_SIDE / Math.min(wide, high))
    const pictures = new CanvasSink(track, { width: Math.round(wide * scale), height: Math.round(high * scale), fit: 'fill', poolSize: 2 })
    const many = Math.max(0, Math.ceil(to * LOOKS_PER_SECOND) - from)
    const moments = Array.from({ length: many }, (_, i) => start + (from + i) / LOOKS_PER_SECOND)
    let before: Hand[] = []
    for await (const picture of pictures.canvasesAtTimestamps(moments)) {
      if (signal.aborted) return
      const found = picture && (await handsIn(new VideoFrame(picture.canvas, { timestamp: Math.round(picture.timestamp * 1e6) })))
      if (signal.aborted) return
      const hands = (found ?? []).map(handOf)
      yield picture && !found ? UNKNOWN : heightOf(hands, before)
      before = hands
    }
  } finally {
    letFilmFinderGo()
    input.dispose()
  }
}
