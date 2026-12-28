// Which part of the camera's picture is you. Only that part is sent, filmed and shown, so nobody else is ever read.
import { COULD_BE_YOU, CUT_WHEN_UNDER, SIGNING_ROOM } from './numbers.ts'

/** 0 to 1 across the camera's picture. x and y are its middle. */
export type Face = { x: number; y: number; width: number }
export type Size = { width: number; height: number }
/** In the camera's own dots. `hide` is where somebody else is: painted over, in dots of what's cut out. */
export type Cut = { x: number; y: number; width: number; height: number; hide?: { x: number; width: number } }

const between = (least: number, value: number, most: number) => Math.min(Math.max(value, least), most)

/** The biggest part with the right shape. When somebody sits far away, a smaller one round them, so their hands are easier to read. */
export function cutFor(camera: Size, shape: Size, you?: Face, other?: Face): Cut {
  const biggest = Math.min(camera.width / shape.width, camera.height / shape.height)
  const needed = you ? (you.width * camera.width * SIGNING_ROOM.width) / shape.width : biggest
  const scale = needed < biggest * CUT_WHEN_UNDER ? needed : biggest
  const width = shape.width * scale, height = shape.height * scale
  const x = between(0, (you?.x ?? 0.5) * camera.width - width / 2, camera.width - width)
  const y = between(0, you ? you.y * camera.height - height * SIGNING_ROOM.faceFromTop : (camera.height - height) / 2, camera.height - height)
  if (!you || !other) return { x, y, width, height }
  const middle = between(0, ((you.x + other.x) / 2) * camera.width - x, width)
  return { x, y, width, height, hide: other.x < you.x ? { x: 0, width: middle } : { x: middle, width: width - middle } }
}

/** The people who could be signing: the nearest one, and anybody about as near. From left to right, as the camera sees them. */
export function couldBeYou(faces: Face[]) {
  const nearest = Math.max(0, ...faces.map(({ width }) => width))
  return faces.filter(({ width }) => width >= nearest * COULD_BE_YOU).toSorted((a, b) => a.x - b.x)
}

const apart = (a: Face, b: Face) => Math.hypot(a.x - b.x, a.y - b.y)
/** The same person a moment later. */
export const nearestTo = (face: Face, faces: Face[]) => faces.reduce<Face | undefined>((best, one) => (!best || apart(face, one) < apart(face, best) ? one : best), undefined)
