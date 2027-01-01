// How each mark is drawn, as lines a pen could make. Everything's measured in the screen's own points. `one` is how many of the picture's units make a point,
// so a line on a big photo that's shown small is just as thick as one on the screen.
import type { Box, Placed } from '@kakite/core/asking/seeing'

export type Stroke = {
  d: string
  /** `wash` lies over words like a highlighter, this `high`. */ is: 'line' | 'wash' | 'fill'
  high?: number
  /** What it lies over. */ over?: Box
  color?: string | undefined
  from?: Placed['from']
}
export type Label = {
  x: number
  y: number
  words: string
  /** One or two letters fit in a dot. */ isDot: boolean
  color?: string | undefined
}
export type Drawing = {
  strokes: Stroke[]
  label?: Label
  /** Turned round this point, for a page that isn't straight. */ turn?:
    | { by: number; x: number; y: number }
    | undefined
}

export const PEN = 4.5,
  DOT = 15
const LONGEST_IN_DOT = 2,
  STEPS = 72
/** A box this much wider than it's high is a line of words, or a field. */
const WIDE = 3

const n = (value: number) => value.toFixed(1)
const path = (points: [number, number][]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('')

/** Half the line, and a little air. Two cells of a table touch each other: then the ring stays just inside its own. */
const LINE_AND_AIR = 5,
  INSIDE = -4
/** How far out a ring may go on each side, before it lies on the words beside it. */
function roomRound([x, y, w, h]: Box, out: { x: number; y: number }, there: Box[], one: number) {
  const room = { left: out.x, right: out.x, up: out.y, down: out.y },
    less = (now: number, gap: number) => Math.min(now, gap <= 0 ? INSIDE : Math.max(0, gap / one - LINE_AND_AIR))
  for (const [bx, by, bw, bh] of there) {
    const isBeside = by < y + h * 0.75 && by + bh > y + h * 0.25,
      isOver = bx < x + w - one && bx + bw > x + one
    if (isBeside && bx >= x + w - one) room.right = less(room.right, bx - x - w)
    if (isBeside && bx + bw <= x + one) room.left = less(room.left, x - bx - bw)
    // Lines of words nearly touch, and a line under some of them does no harm.
    if (isOver && by >= y + h - one) room.down = Math.max(1, less(room.down, by - y - h))
    if (isOver && by + bh <= y + one) room.up = Math.max(1, less(room.up, y - by - bh))
  }
  return room
}
/** Round by hand: it begins at the top, goes round once and a bit, and ends beside where it began. */
function ring(box: Box, there: Box[], one: number) {
  // Close round something as small as a tick box, or it covers the words beside it.
  const [x, y, w, h] = box,
    isWide = w > WIDE * h,
    e = isWide ? 0.22 : 1,
    out = isWide
      ? { x: 8, y: 7 }
      : { x: Math.min(15, Math.max(5, w / one / 2.5)), y: Math.min(13, Math.max(5, h / one / 2.5)) }
  const { left, right, up, down } = roomRound(box, out, there, one),
    wide = w + (left + right) * one,
    high = h + (up + down) * one,
    middle = [x - left * one + wide / 2, y - up * one + high / 2] as const
  const bend = (value: number) => Math.sign(value) * Math.abs(value) ** e
  return path(
    Array.from({ length: STEPS }, (_, i) => {
      const part = i / (STEPS - 1),
        a = -2.2 + part * 6.9,
        q = isWide ? 1 + part * 0.012 : 1 + 0.03 * Math.sin(a * 1.7) + part * 0.04
      return [middle[0] + (bend(Math.cos(a)) * wide * q) / 2, middle[1] + (bend(Math.sin(a)) * high * q) / 2]
    }),
  )
}
const under = ([x, y, w, h]: Box, one: number) =>
  `M${n(x - 2 * one)} ${n(y + h + 4 * one)}Q${n(x + w * 0.45)} ${n(y + h + 7.5 * one)} ${n(x + w + 3 * one)} ${n(y + h + 3 * one)}`
/** Through a line of words, or a cross over everything else. */
const cross = ([x, y, w, h]: Box, one: number) =>
  w > WIDE * h
    ? [
        `M${n(x - 5 * one)} ${n(y + h * 0.58)}Q${n(x + w * 0.5)} ${n(y + h * 0.4)} ${n(x + w + 6 * one)} ${n(y + h * 0.5)}`,
      ]
    : [
        `M${n(x - 3 * one)} ${n(y - 2 * one)}Q${n(x + w * 0.55)} ${n(y + h * 0.42)} ${n(x + w + 4 * one)} ${n(y + h + 3 * one)}`,
        `M${n(x + w + 3 * one)} ${n(y - 3 * one)}Q${n(x + w * 0.42)} ${n(y + h * 0.5)} ${n(x - 4 * one)} ${n(y + h + 2 * one)}`,
      ]

/** From the side with room, to just before it. */
function arrow([x, y, w, h]: Box, wide: number, high: number, one: number) {
  const long = 84 * one,
    right = x + w + long < wide || x - long < 0,
    below = y + h + long < high
  const end: [number, number] = [right ? x + w + 9 * one : x - 9 * one, y + h / 2],
    way = right ? 1 : -1,
    down = below ? 1 : -1
  const start: [number, number] = [end[0] + way * 66 * one, end[1] + down * 46 * one],
    turn: [number, number] = [end[0] + way * 52 * one, end[1] + down * 4 * one],
    tip = 15 * one
  return {
    start,
    strokes: [
      `M${n(start[0])} ${n(start[1])}Q${n(turn[0])} ${n(turn[1])} ${n(end[0])} ${n(end[1])}`,
      `M${n(end[0] + way * tip)} ${n(end[1] - tip * 0.72)}L${n(end[0])} ${n(end[1])}L${n(end[0] + way * tip)} ${n(end[1] + tip * 0.8)}`,
    ],
  }
}

/** A line of words comes in pieces, one for each part of a row. Marked the same way, they're one. In a table a row is many things, and there's more between two of them than between two words. */
const GOES_ON = new Set<Placed['how']>(['highlight', 'line', 'cross']),
  BETWEEN_WORDS = 0.8
function together(marks: Placed[]) {
  const all: Placed[] = []
  for (const mark of marks) {
    const last = all.at(-1),
      a = last?.box,
      b = mark.box
    if (
      last &&
      a &&
      b &&
      last.how === mark.how &&
      GOES_ON.has(mark.how) &&
      last.says === mark.says &&
      last.color === mark.color &&
      !last.tilt &&
      !mark.tilt &&
      Math.max(a[0], b[0]) - Math.min(a[0] + a[2], b[0] + b[2]) < Math.min(a[3], b[3]) * BETWEEN_WORDS &&
      Math.abs(a[1] + a[3] / 2 - b[1] - b[3] / 2) < Math.min(a[3], b[3]) / 2
    ) {
      const x = Math.min(a[0], b[0]),
        y = Math.min(a[1], b[1])
      all[all.length - 1] = {
        ...last,
        box: [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y],
      }
    } else all.push(mark)
  }
  return all
}

const shared = ([ax, ay, aw, ah]: Box, [bx, by, bw, bh]: Box) =>
  Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx)) *
  Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by))

/** A number goes this much further out when something's in its way, and each step has to be worth it. */
const FARTHER = [0, 14, 30],
  A_STEP_COSTS = 0.06

/** `words`: where there are words, so no ring and no number lies on one if there's another place for it. `ink`: where something stands on a picture, for the numbers only. */
export function drawingOf(
  marks: Placed[],
  {
    width,
    height,
    one,
    words: there = [],
    ink = [],
  }: { width: number; height: number; one: number; words?: Box[]; ink?: Box[] },
): Drawing[] {
  const inside = (value: number, most: number) => Math.min(most - (DOT + 4) * one, Math.max((DOT + 4) * one, value)),
    taken: Box[] = [...there, ...ink]
  /** Beside its upper left corner, where a list has its numbers. Or else at one of the others. */
  const beside = ([x, y, w, h]: Box, turned: (x: number, y: number) => readonly [number, number]) => {
    const r = DOT * one,
      places = FARTHER.flatMap((far, step) => {
        const left = x - (16 + far) * one,
          right = x + w + (16 + far) * one,
          up = y - (8 + far) * one,
          down = y + h + (8 + far) * one
        return (
          [
            [left, y - 8 * one],
            [right, y - 8 * one],
            [left, y + h + 8 * one],
            [right, y + h + 8 * one],
            [left - 14 * one, y + h / 2],
            [right + 14 * one, y + h / 2],
            [x + r, up - r],
            [x + r, down + r],
          ] as const
        ).map(([cx, cy]) => ({ cx, cy, step }))
      })
    const free = places.map(({ cx, cy, step }) => {
      const [tx, ty] = turned(cx, cy),
        at = [inside(tx, width), inside(ty, height)] as const,
        box: Box = [at[0] - r, at[1] - r, r * 2, r * 2]
      return {
        at,
        box,
        over: taken.reduce((sum, other) => sum + shared(box, other), 0) + step * A_STEP_COSTS * (r * 2) ** 2,
      }
    })
    const best = free.reduce((a, b) => (b.over < a.over ? b : a))
    taken.push(best.box)
    return best.at
  }
  return together(marks).flatMap(({ how, box, path: d, filled, color, says, from, tilt }): Drawing[] => {
    const label = (x: number, y: number) =>
      says
        ? {
            label: {
              x: inside(x, width),
              y: inside(y, height),
              words: says,
              isDot: says.length <= LONGEST_IN_DOT,
              color,
            },
          }
        : {}
    if (how === 'pen') return d ? [{ strokes: [{ d, is: filled ? 'fill' : 'line', color, from }] }] : []
    if (!box) return []
    const [x, y, w, h] = box,
      line = (stroke: string): Stroke => ({ d: stroke, is: 'line', color }),
      turn = tilt ? { by: tilt, x: x + w / 2, y: y + h / 2 } : undefined
    const turned = (px: number, py: number): readonly [number, number] => {
      if (!turn) return [px, py]
      const a = (turn.by * Math.PI) / 180,
        dx = px - turn.x,
        dy = py - turn.y
      return [turn.x + dx * Math.cos(a) - dy * Math.sin(a), turn.y + dx * Math.sin(a) + dy * Math.cos(a)]
    }
    const corner = { turn, ...(says ? label(...beside(box, turned)) : {}) }
    if (how === 'ring') return [{ strokes: [line(ring(box, there, one))], ...corner }]
    if (how === 'highlight')
      return [
        {
          strokes: [
            {
              d: `M${n(x - 3 * one)} ${n(y + h / 2 + one)}L${n(x + w + 3 * one)} ${n(y + h / 2 - one)}`,
              is: 'wash',
              high: h + 5 * one,
              over: box,
              color,
            },
          ],
          ...corner,
        },
      ]
    if (how === 'line') return [{ strokes: [line(under(box, one))], ...corner }]
    if (how === 'cross') return [{ strokes: cross(box, one).map(line), ...corner }]
    if (how === 'arrow') {
      const { start, strokes } = arrow(box, width, height, one)
      return [{ strokes: strokes.map(line), turn, ...label(...turned(...start)) }]
    }
    return [{ strokes: [], ...corner }]
  })
}
