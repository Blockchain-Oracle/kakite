// Which part of the camera's picture is you. Only that part is sent, filmed and shown, so nobody else is ever read.
import { COULD_BE_YOU, CUT_WHEN_UNDER, SAME_FACE_WITHIN, SIGNING_ROOM } from './numbers.ts'

/** 0 to 1 across the camera's picture. x and y are its middle. */
export type Face = { x: number; y: number; width: number }
export type Size = { width: number; height: number }
/** In the camera's own dots. */
export type Frame = { x: number; y: number; width: number; height: number }
/** `hide` is where other people are: painted over, in dots of the frame. */
export type Cut = Frame & { hide: { x: number; width: number }[] }

const between = (least: number, value: number, most: number) => Math.min(Math.max(value, least), most)

/** The biggest part with the right shape. When somebody sits far away, a smaller one round them, so their hands are easier to read. */
export function frameFor(camera: Size, shape: Size, you?: Face): Frame {
  const biggest = Math.min(camera.width / shape.width, camera.height / shape.height)
  const needed = you ? (you.width * camera.width * SIGNING_ROOM.width) / shape.width : biggest
  const scale = needed < biggest * CUT_WHEN_UNDER ? needed : biggest
  const width = shape.width * scale,
    height = shape.height * scale
  return {
    x: between(0, (you?.x ?? 0.5) * camera.width - width / 2, camera.width - width),
    y: between(
      0,
      you ? you.y * camera.height - height * SIGNING_ROOM.faceFromTop : (camera.height - height) / 2,
      camera.height - height,
    ),
    width,
    height,
  }
}

/** From halfway to the next person on each side, everything is painted over. */
export function hideFor(camera: Size, { x, width }: Frame, you: Face, others: Face[]): Cut['hide'] {
  const halfway = (one: number) => between(0, ((you.x + one) / 2) * camera.width - x, width)
  const left = others.filter((one) => one.x < you.x).map((one) => one.x),
    right = others.filter((one) => one.x >= you.x).map((one) => one.x)
  return [
    ...(left.length ? [{ x: 0, width: halfway(Math.max(...left)) }] : []),
    ...(right.length ? [{ x: halfway(Math.min(...right)), width: width - halfway(Math.min(...right)) }] : []),
  ]
}

/** The people who could be signing: the nearest one, and anybody about as near. From left to right, as the camera sees them. */
export function couldBeYou(faces: Face[]) {
  const nearest = Math.max(0, ...faces.map(({ width }) => width))
  return faces.filter(({ width }) => width >= nearest * COULD_BE_YOU).toSorted((a, b) => a.x - b.x)
}

const apart = (a: Face, b: Face) => Math.hypot(a.x - b.x, a.y - b.y)
/** The same person a moment later. A face is missed now and then, and then nobody is you: never whoever is next to you. */
export const sameAs = (face: Face, faces: Face[]) =>
  faces
    .filter((one) => apart(face, one) < face.width * SAME_FACE_WITHIN)
    .toSorted((a, b) => apart(face, a) - apart(face, b))[0]
