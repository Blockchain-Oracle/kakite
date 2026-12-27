// The ribbon is one line that starts thin at each hand and is thick in the middle.
// Worked out from numbers alone, so the server can draw it and nothing shifts when the page wakes up.

type Point = { x: number; y: number }

/** A place on the ribbon: where it is, which way it runs (radians) and how thick it is there. */
export type Stop = Point & { angle: number; width: number }

export type RibbonShape = {
  /** Absolute `M` and `C` commands only. */
  path: string
  thin: number
  thick: number
  /** Shares of the length (0 to 1) between which it thickens, then thins again. */
  grow: readonly [number, number]
  shrink: readonly [number, number]
  /** How many short straight pieces it is drawn with. A small mark needs far fewer than a wide scene. */
  pieces?: number
}

const STEPS_PER_CURVE = 60
const PIECES = 420

const pointsOf = (path: string): Point[] => {
  const values = path.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []
  return Array.from({ length: values.length / 2 }, (_, i) => ({ x: values[i * 2]!, y: values[i * 2 + 1]! }))
}

const onCurve = (a: Point, b: Point, c: Point, d: Point, t: number): Point => {
  const u = 1 - t
  const mix = (p: number, q: number, r: number, s: number) =>
    u * u * u * p + 3 * u * u * t * q + 3 * u * t * t * r + t * t * t * s
  return { x: mix(a.x, b.x, c.x, d.x), y: mix(a.y, b.y, c.y, d.y) }
}

const flatten = (path: string): Point[] => {
  const [start, ...rest] = pointsOf(path)
  const line = [start!]
  let from = start!
  for (let i = 0; i + 2 < rest.length; i += 3) {
    const [b, c, d] = [rest[i]!, rest[i + 1]!, rest[i + 2]!]
    for (let step = 1; step <= STEPS_PER_CURVE; step++) line.push(onCurve(from, b, c, d, step / STEPS_PER_CURVE))
    from = d
  }
  return line
}

const smooth = (from: number, to: number, at: number) => {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

const line = (points: Point[]) => `M${points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`

const edgeOf = (side: 1 | -1) => ({ x, y, angle, width }: Stop) => ({
  x: x - (Math.sin(angle) * side * width) / 2,
  y: y + (Math.cos(angle) * side * width) / 2,
})

export const layRibbon = ({ path, thin, thick, grow, shrink, pieces = PIECES }: RibbonShape) => {
  const flat = flatten(path)
  const reached = [0]
  for (let i = 1; i < flat.length; i++) {
    reached.push(reached[i - 1]! + Math.hypot(flat[i]!.x - flat[i - 1]!.x, flat[i]!.y - flat[i - 1]!.y))
  }
  const length = reached.at(-1)!

  let segment = 1
  const even = Array.from({ length: pieces + 1 }, (_, i) => {
    const target = (i / pieces) * length
    while (segment < flat.length - 1 && reached[segment]! < target) segment++
    const [a, b] = [flat[segment - 1]!, flat[segment]!]
    const share = (target - reached[segment - 1]!) / (reached[segment]! - reached[segment - 1]! || 1)
    return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share }
  })

  const stops: Stop[] = even.map((point, i) => {
    const before = even[Math.max(0, i - 1)]!
    const after = even[Math.min(pieces, i + 1)]!
    const at = i / pieces
    return {
      ...point,
      angle: Math.atan2(after.y - before.y, after.x - before.x),
      width: thin + (thick - thin) * smooth(...grow, at) * (1 - smooth(...shrink, at)),
    }
  })

  const first = Math.floor(grow[0] * pieces)
  const last = Math.ceil(shrink[1] * pieces)
  const middle = Math.round((first + last) / 2)
  const wide = stops.slice(first, last + 1)

  return {
    length,
    /** The thick stretch only. Things that ride the ribbon ride these. */
    wide,
    wideLength: ((last - first) / pieces) * length,
    /** Thin lines, each drawn outwards from its hand. */
    fromLeft: line(stops.slice(0, first + 1)),
    fromRight: line(stops.slice(last).toReversed()),
    band: `${line([...wide.map(edgeOf(1)), ...wide.map(edgeOf(-1)).toReversed()])}Z`,
    /** Middle lines of the band, used to reveal it from both ends at once. They overlap a little, or a crack shows. */
    bandFromLeft: line(stops.slice(first, middle + 4)),
    bandFromRight: line(stops.slice(middle - 3, last + 1).toReversed()),
  }
}

export type Ribbon = ReturnType<typeof layRibbon>

/** A stretch of the thick part on its own (shares of it, 0 to 1), to lay over the rest where the ribbon crosses itself. */
export const strandOf = ({ wide }: Ribbon, from: number, to: number) => {
  const stops = wide.slice(Math.floor(from * wide.length), Math.ceil(to * wide.length))
  return {
    band: `${line([...stops.map(edgeOf(1)), ...stops.map(edgeOf(-1)).toReversed()])}Z`,
    /** Its two long sides only, so no line is drawn across the ribbon where the stretch begins and ends. */
    sides: `${line(stops.map(edgeOf(1)))}${line(stops.map(edgeOf(-1)))}`,
  }
}

/** The place a given distance along the thick stretch, between two stops if need be. */
export const placeOn = ({ wide, wideLength }: Ribbon, distance: number): Stop => {
  const at = Math.min(wide.length - 1, Math.max(0, (distance / wideLength) * (wide.length - 1)))
  const [a, b] = [wide[Math.floor(at)]!, wide[Math.ceil(at)]!]
  const share = at % 1
  const mix = (p: number, q: number) => p + (q - p) * share
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), angle: mix(a.angle, b.angle), width: mix(a.width, b.width) }
}

/** The lower edge for a picture that sits on the ribbon: the ribbon's middle line, read right to left. */
export const pictureEdge = ({ wide }: Ribbon, from: number, to: number, below: number) =>
  wide
    .filter(({ x, y }) => x >= from && x <= to && y > below)
    .toReversed()
    .map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`)
    .join('L')
