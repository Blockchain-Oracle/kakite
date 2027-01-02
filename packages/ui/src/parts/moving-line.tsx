// The lines that move: one with what there is to hear, one with your hands. So you see that it hears and sees, before a word is there.
import type { Turn } from '@kakite/core/signing/turn'
import type { Talk } from '@kakite/core/talk/talk'
import { useEffect, useRef } from 'react'

/** One soft line through all of its points. */
function lineThrough(points: number, x: (i: number) => number, y: (i: number) => number) {
  let line = `M${x(0)} ${y(0)}`
  for (let i = 1; i < points; i += 1)
    line += `Q${x(i - 1)} ${y(i - 1)} ${(x(i - 1) + x(i)) / 2} ${(y(i - 1) + y(i)) / 2}`
  return line
}
/** Asks `next` for the line as often as the screen draws. */
function drawAgainAndAgain(path: SVGPathElement | null, next: () => string) {
  let frame = 0
  const draw = () => {
    frame = requestAnimationFrame(draw)
    path?.setAttribute('d', next())
  }
  draw()
  return () => cancelAnimationFrame(frame)
}

const ROOM = {
    points: 48,
    width: 800,
    height: 60,
    highest: 26,
    /** Never quite still, or it looks like it has stopped. */ least: 0.05,
    follows: 0.18,
    runs: 0.09,
  },
  HANDS = {
    points: 26,
    width: 200,
    height: 26,
    highest: 11,
    follows: 0.35,
    runs: 0.22,
    fullSpeed: 3,
    whileReading: 0.45,
    /** This many frames without a new measurement, and the hands are still. */ stillAfter: 12,
  }
const along =
  ({ points, width }: { points: number; width: number }, edge: number) =>
  (i: number) =>
    edge + (i / (points - 1)) * (width - 2 * edge)

/** What the microphone hears. */
export function RoomLine({ talk, className }: { talk: Talk; className: string }) {
  const path = useRef<SVGPathElement>(null)
  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    let phase = 0,
      loud = ROOM.least
    return drawAgainAndAgain(path.current, () => {
      loud += (Math.max(ROOM.least, talk.level() ?? 0) - loud) * ROOM.follows
      if (!calm.matches) phase += ROOM.runs
      return lineThrough(ROOM.points, along(ROOM, 3), (i) => {
        // Largest in the middle, and tied down at both ends.
        const ends = Math.sin((i / (ROOM.points - 1)) * Math.PI),
          wave = Math.sin(i * 0.55 - phase) * 0.7 + Math.sin(i * 0.23 + phase * 0.6) * 0.3
        return ROOM.height / 2 + ends * loud * ROOM.highest * wave
      })
    })
  }, [talk])
  return (
    <svg
      className={`room-line ${className}`}
      viewBox={`0 0 ${ROOM.width} ${ROOM.height}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <path ref={path} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** From your camera there's a list that gets longer. From whoever signs to you it's how much they move right now, from 0 to 1. */
export type Moves = { moves: Readonly<Turn['moves']> | number }
/** The line under your picture: how much your hands really move. While it reads, a small steady wave. */
export function Movement({ turn, reads = false }: { turn: Moves; reads?: boolean }) {
  const path = useRef<SVGPathElement>(null)
  useEffect(() => {
    const wave = Array<number>(HANDS.points).fill(0)
    let phase = 0,
      seen = 0,
      quiet = 0
    return drawAgainAndAgain(path.current, () => {
      const { moves } = turn,
        isList = typeof moves !== 'number',
        long = isList ? moves.length : -1
      quiet = isList && long === seen ? quiet + 1 : 0
      seen = long
      const level = reads
          ? HANDS.whileReading
          : !isList
            ? moves
            : quiet > HANDS.stillAfter
              ? 0
              : Math.min(1, (moves.at(-1) ?? 0) / HANDS.fullSpeed),
        before = wave.at(-1)!
      wave.push(before + (level - before) * HANDS.follows)
      wave.shift()
      phase += HANDS.runs
      return lineThrough(
        HANDS.points,
        along(HANDS, 2),
        (i) => HANDS.height / 2 + Math.sin(i * 1.15 - phase) * wave[i]! * HANDS.highest,
      )
    })
  }, [turn, reads])
  return (
    <svg
      className="hand-movement"
      viewBox={`0 0 ${HANDS.width} ${HANDS.height}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <path ref={path} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
