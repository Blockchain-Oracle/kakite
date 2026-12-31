// What Kakite draws on your screen, or on a picture you gave it. A pen you can see goes along each line. It's lime with a dark edge, so it shows on every colour.
// Everything that matters is written on the lines themselves, so the same drawing can be kept as a picture.
import type { Ink } from '@kakite/core/ink'
import type { Box, Placed } from '@kakite/core/seeing'
import type { CSSProperties, ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { DOT, drawingOf, PEN, type Label, type Stroke } from './strokes.ts'

const LIT = '#d5f53b',
  EDGE = '#08090b'
/** One after the other, and never so slow that somebody waits for the end of it. */
const A_LINE_S = 0.55,
  ALL_OF_IT_S = 2.6

/** Over another app it can only lie on top, so it's thin enough to read through. On a light picture of ours it's like a real highlighter: what's dark stays dark. */
const ON_TOP = 0.34,
  LIKE_INK = 0.85

type Props = {
  marks: Placed[]
  width: number
  height: number
  /** How many of these units make one point on the screen. */ one?: number
  /** Where there are words. */ words?: Box[]
  /** What stands on it, when it's a picture. */ ink?: Pick<Ink, 'busy'> & Partial<Ink>
}

const wash = ({ d, high, color = LIT }: Stroke, when: CSSProperties, strong: number) => (
  <path
    className="draws"
    style={when}
    pathLength={1}
    d={d}
    stroke={color}
    strokeWidth={high}
    strokeOpacity={strong}
    strokeLinecap="butt"
  />
)

export function Drawn({ marks, width, height, one = 1, words = [], ink }: Props) {
  const all = drawingOf(marks, { width, height, one, words, ink: ink?.busy ?? [] }),
    count = all.reduce((sum, { strokes }) => sum + strokes.length, 0),
    each = Math.min(A_LINE_S, ALL_OF_IT_S / Math.max(1, count))
  const isInk = ({ over }: Stroke) => over !== undefined && ink?.isDark?.(over) === false
  /** `draws`: what of a stroke belongs on this layer. */
  const layer = (
    name: string,
    draws: (stroke: Stroke, when: CSSProperties, thick: number) => ReactNode,
    isTop: boolean,
  ) => (
    <svg
      className={name}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {all.map(({ strokes, label, turn }, i) => {
        const before = all.slice(0, i).reduce((sum, { strokes: { length } }) => sum + length, 0)
        return (
          <g key={i}>
            {strokes.map((stroke, j) => {
              const { from } = stroke,
                moved = from
                  ? `translate(${from.x} ${from.y}) scale(${from.scale})`
                  : turn && `rotate(${turn.by} ${turn.x} ${turn.y})`
              return (
                <g key={j} {...(moved && { transform: moved })}>
                  {draws(
                    stroke,
                    { '--at': `${(before + j) * each}s`, '--for': `${each * 1.5}s` } as CSSProperties,
                    (PEN * one) / (from?.scale ?? 1),
                  )}
                </g>
              )
            })}
            {isTop && label && <Said {...label} one={one} at={(before + strokes.length) * each} />}
          </g>
        )
      })}
    </svg>
  )
  return (
    <>
      {all.some(({ strokes }) => strokes.some(isInk)) &&
        layer('drawn like-ink', (stroke, when) => isInk(stroke) && wash(stroke, when, LIKE_INK), false)}
      {layer(
        'drawn',
        (stroke, when, thick) => {
          const { d, is, color = LIT } = stroke
          if (is === 'fill')
            return <path className="fades" style={when} d={d} fill={color} stroke={EDGE} strokeWidth={thick * 0.5} />
          return (
            <>
              {is === 'wash' && !isInk(stroke) && wash(stroke, when, ON_TOP)}
              {is === 'line' && (
                <>
                  <path className="draws" style={when} pathLength={1} d={d} stroke={EDGE} strokeWidth={thick * 1.75} />
                  <path className="draws" style={when} pathLength={1} d={d} stroke={color} strokeWidth={thick} />
                </>
              )}
              <circle
                className="pen"
                style={{ ...when, offsetPath: `path("${d}")` }}
                r={thick * 1.7}
                fill={color}
                stroke={EDGE}
                strokeWidth={thick * 0.6}
                opacity={0}
              />
            </>
          )
        },
        true,
      )}
    </>
  )
}

/** A number in a dot, or a word or two on a strip. */
function Said({ x, y, words, isDot, color = LIT, one, at }: Label & { one: number; at: number }) {
  const size = 17 * one,
    wide = isDot ? DOT * 2 * one : (words.length * 9.2 + 24) * one,
    high = DOT * 2 * one
  return (
    <g className="fades" style={{ '--at': `${at}s`, '--for': '0.2s' } as CSSProperties}>
      <rect
        x={x - wide / 2}
        y={y - high / 2}
        width={wide}
        height={high}
        rx={high / 2}
        fill={color}
        stroke={EDGE}
        strokeWidth={2 * one}
      />
      <text
        x={x}
        y={y + size * 0.35}
        textAnchor="middle"
        fontSize={size}
        fontWeight={700}
        fontFamily="'Google Sans Flex Variable', system-ui, sans-serif"
        fill="#14151a"
      >
        {words}
      </text>
    </g>
  )
}

/** A picture and what's drawn on it, as one picture to keep. */
export async function asPicture({
  picture,
  width,
  height,
  one,
  marks,
  ink,
}: {
  picture: string
  width: number
  height: number
  one: number
  marks: Placed[]
  ink?: Ink
}): Promise<Blob> {
  const place = document.createElement('div'),
    root = createRoot(place)
  // Asked for while something else is being drawn, React would do this one later, and there'd be nothing yet.
  await new Promise((go) => {
    setTimeout(go)
  })
  flushSync(() => root.render(<Drawn marks={marks} width={width} height={height} one={one} {...(ink && { ink })} />))
  const layers = [...place.children].map((lines) => {
    lines.setAttribute('width', String(width))
    lines.setAttribute('height', String(height))
    return {
      from: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(lines))}`,
      isInk: lines.classList.contains('like-ink'),
    }
  })
  root.unmount()
  const canvas = document.createElement('canvas'),
    pen = canvas.getContext('2d')!
  Object.assign(canvas, { width, height })
  for (const { from, isInk } of [{ from: picture, isInk: false }, ...layers]) {
    const it = new Image()
    it.src = from
    await it.decode()
    pen.globalCompositeOperation = isInk ? 'multiply' : 'source-over'
    pen.drawImage(it, 0, 0, width, height)
  }
  return new Promise((made, failed) => {
    canvas.toBlob((bytes) => (bytes ? made(bytes) : failed(new Error('no picture'))))
  })
}
