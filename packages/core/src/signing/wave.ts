// Tells a wave at the camera from everything else hands do. All sizes are in the person's own hands and faces, so it holds near and far.
import type { SeenFace } from './hands.worker.ts'
import { WAVE } from './numbers.ts'
import type { Point } from './watching.ts'

/** One look while nobody is signing. `shape` is the picture's width over its height. */
export type WaveLook = { hands: Point[][]; faces: SeenFace[]; shape: number }
/** `seen` says so at once. `go` comes when the hand is down again, so the wave itself is never read as a sign. */
export type Waved = 'seen' | 'go' | undefined

const WRIST = 0
/** The middle joint and the tip of each finger. A thumb says nothing. */
const FINGERS = [
  [6, 8],
  [10, 12],
  [14, 16],
  [18, 20],
] as const
const KNUCKLE = 9
const MIDDLE_TIP = 12

/** One hand held up, seen from the face it belongs to. */
type Held = { tip: number; height: number; long: number }

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** With every finger straight, or nothing. */
export function openHand(hand: Point[]) {
  const [wrist, knuckle, tip] = [hand[WRIST], hand[KNUCKLE], hand[MIDDLE_TIP]]
  if (!wrist || !knuckle || !tip) return undefined
  const isOpen = FINGERS.every(([joint, end]) => {
    const [a, b] = [hand[joint], hand[end]]
    return a !== undefined && b !== undefined && apart(b, wrist) > apart(a, wrist) * WAVE.straight
  })
  return isOpen ? { wrist, knuckle, tip, long: apart(wrist, tip) } : undefined
}

/** An open hand held up beside this face, or nothing. */
function heldUp(hand: Point[], face: SeenFace): Held | undefined {
  const its = openHand(hand)
  if (!its) return undefined
  const { wrist, knuckle, tip, long } = its
  const isTheirs =
    long > face.width * WAVE.hand.least &&
    long < face.width * WAVE.hand.most &&
    Math.abs(wrist.x - face.x) < face.width * WAVE.reach
  const isUp = wrist.y - tip.y > long * WAVE.upright && tip.y < face.y + face.width
  return isTheirs && isUp ? { tip: tip.x - face.x, height: knuckle.y - face.y, long } : undefined
}

/** The nearest person, if they're close and looking at the camera. */
function facing(faces: SeenFace[]): SeenFace | undefined {
  const nearest = faces.reduce<SeenFace | undefined>((a, b) => (a && a.width >= b.width ? a : b), undefined)
  return nearest && nearest.width >= WAVE.near && Math.abs(nearest.turned) <= WAVE.turned ? nearest : undefined
}

/** One hand is sometimes found twice, and it's still one. Two hands up is clapping without sound, or a sign. */
function onlyOne([hand, ...others]: Held[]): Held | undefined {
  return hand &&
    others.every(({ tip, height }) => Math.hypot(tip - hand.tip, height - hand.height) < hand.long * WAVE.sameHand)
    ? hand
    : undefined
}

/** Times the fingertips turned round, a good part of the hand's own length apart. */
export function swingsIn(track: readonly { tip: number; long: number }[]): number {
  let swings = 0
  let way = 0
  let edge = track[0]?.tip ?? 0
  for (const { tip, long } of track) {
    const moved = tip - edge
    if (way !== 0 && Math.sign(moved) === way) edge = tip
    else if (Math.abs(moved) > long * WAVE.swing) {
      way = Math.sign(moved)
      edge = tip
      swings += 1
    }
  }
  return swings
}

/** Ask it after every look. */
export function watchForWave() {
  let track: (Held & { at: number })[] = []
  let seen: { at: number; movedAt: number; swings: number } | undefined

  const follow = (hand: Held, now: number, face: SeenFace) => {
    // A wave goes from side to side. What came before the hand rose or sank to here belongs to something else.
    const from = track.findLastIndex(
      ({ at, height }) => now - at > WAVE.withinMs || Math.abs(height - hand.height) > face.width * WAVE.level,
    )
    track = [...track.slice(from + 1), { at: now, ...hand }]
  }

  return ({ hands, faces, shape }: WaveLook, now: number): Waved => {
    // From here on every size is in heights of the picture, across as well as up.
    const face = facing(faces.map((one) => ({ ...one, x: one.x * shape, width: one.width * shape })))
    const hand =
      face &&
      onlyOne(
        hands.flatMap(
          (points) =>
            heldUp(
              points.map(({ x, y }) => ({ x: x * shape, y })),
              face,
            ) ?? [],
        ),
      )
    const last = track.at(-1)
    if (hand) follow(hand, now, face)
    else if (!last || now - last.at > WAVE.missedMs) track = []

    const swings = swingsIn(track)
    if (!seen) {
      if (swings < WAVE.swings) return undefined
      seen = { at: now, movedAt: now, swings }
      return 'seen'
    }
    if (swings > seen.swings) seen = { ...seen, movedAt: now, swings }
    if (track.length > 0 && now - seen.movedAt < WAVE.stillMs && now - seen.at < WAVE.atMostMs) return undefined
    seen = undefined
    track = []
    return 'go'
  }
}
