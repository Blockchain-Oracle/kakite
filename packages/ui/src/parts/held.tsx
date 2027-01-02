// The words somebody selected, in another app or on a page of ours: the marker lies on them, and a pen runs along under them while Kakite reads, or through them while it changes them.
import type { HeldHow, Leaving } from '@kakite/core/asking/held'
import { LEAVES_AFTER_MS } from '@kakite/core/cards/card'
import type { Box } from '@kakite/core/asking/seeing'
import { useState, type CSSProperties } from 'react'
import { Drawn } from './drawn.tsx'

/** All of it, however many lines there are. */
const TAKES_S: Record<HeldHow, number> = {
  held: 0.35,
  reads: 2.4,
  changes: 2,
  new: 1.35,
  asks: 0.5,
  leaves: LEAVES_AFTER_MS / 1_000,
  yours: 0.5,
  signs: 1.4,
}
/** The thin line under words, and the one through them. With a dark edge, so they're seen on any page. */
const UNDER = { line: 2.6, edge: 4.5 },
  THROUGH = { line: 4, edge: 6.5 },
  TIP = 6.5,
  TIP_EDGE = 2.4
/** Where the line runs: this far under the words, or at this part of their height. */
const BELOW = 2,
  MIDDLE = 0.56
/** No hand draws quite straight. It's the same line each time, so nothing jumps when the words move. */
const WOBBLE = [-0.6, 1.9, 0.4, 0.7, -1.6, -0.3, 0.2, 2.2, -0.7]
const wobble = (i: number) => WOBBLE[i % WOBBLE.length]!

const along = ([x, y, w, h]: Box, isThrough: boolean, i: number) => {
  const at = isThrough ? y + h * MIDDLE : y + h + BELOW
  return `M${x} ${at + wobble(i * 3)}Q${x + w * 0.45} ${at + wobble(i * 3 + 1)} ${x + w} ${at + wobble(i * 3 + 2)}`
}

type Its = { how: HeldHow; lines: Box[]; numbers?: number[] | undefined; strong?: Box[] | undefined } & Partial<Leaving>

export const Held = (its: Its) => (its.how === 'yours' ? <Yours {...its} /> : <Lines {...its} />)

/** What stands over or under a box is another box, or its name. So the ring keeps closer there than at the sides. */
const OVER = 10,
  BESIDE = 13,
  edgesOf = ([x, y, w, h]: Box): Box[] => [
    [x, y - OVER - 1, w, 1],
    [x, y + h + OVER, w, 1],
    [x - BESIDE - 1, y, 1, h],
    [x + w + BESIDE, y, 1, h],
  ]
/** Each of them keeps its number, also when the one before it is filled in. */
function Yours({ lines, numbers = [] }: Its) {
  const [[width, height]] = useState(() => [innerWidth, innerHeight] as const)
  return lines.map((box, i) => (
    <Drawn
      key={numbers[i]}
      marks={[{ how: 'ring', box, says: String(numbers[i]) }]}
      words={edgesOf(box)}
      width={width}
      height={height}
    />
  ))
}

function Lines({ how, lines, strong = [], since, isStill }: Its) {
  /** It can have begun a moment before anybody knew where the words are. */
  const [late] = useState(() => (since ? (Date.now() - since) / 1_000 : 0))
  const all = lines.reduce((sum, [, , w]) => sum + w, 0),
    isThrough = how === 'changes',
    { line, edge } = isThrough ? THROUGH : UNDER
  return (
    <svg
      className="drawn held"
      data-how={how}
      data-still={isStill || undefined}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      {lines.map((box, i) => {
        const [x, y, w, h] = box,
          before = lines.slice(0, i).reduce((sum, [, , wide]) => sum + wide, 0),
          when = {
            '--at': `${(before / all) * TAKES_S[how] - late}s`,
            '--for': `${(w / all) * TAKES_S[how]}s`,
          } as CSSProperties,
          d = along(box, isThrough, i)
        return (
          // Only its place says which line it is.
          <g key={i} style={when}>
            {how !== 'asks' && <rect className="wash" x={x} y={y} width={w} height={h} />}
            {(how === 'reads' || how === 'changes' || how === 'asks') && (
              <>
                <path className="draws edge" pathLength={1} d={d} strokeWidth={edge} />
                <path className="draws" pathLength={1} d={d} strokeWidth={line} />
                <circle
                  className="pen"
                  style={{ offsetPath: `path("${d}")` }}
                  r={TIP}
                  strokeWidth={TIP_EDGE}
                  opacity={0}
                />
              </>
            )}
          </g>
        )
      })}
      {strong.map(([x, y, w, h]) => (
        <rect key={`${x} ${y} ${w}`} className="wash strong" x={x} y={y} width={w} height={h} />
      ))}
    </svg>
  )
}
