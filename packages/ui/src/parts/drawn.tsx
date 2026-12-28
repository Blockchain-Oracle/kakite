// What Kakite draws on your screen, or on a picture you gave it. A pen you can see goes along each line. It's lime with a dark edge, so it shows on every colour.
// Everything that matters is written on the lines themselves, so the same drawing can be kept as a picture.
import type { Box, Placed } from '@kakite/core/seeing'
import type { CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { DOT, drawingOf, PEN, type Label } from './strokes.ts'

const LIT = '#d5f53b', EDGE = '#08090b'
/** One after the other, and never so slow that somebody waits for the end of it. */
const A_LINE_S = 0.55, ALL_OF_IT_S = 2.6

type Props = { marks: Placed[]; width: number; height: number; /** How many of these units make one point on the screen. */ one?: number; /** Where there are words. */ words?: Box[] }

export function Drawn({ marks, width, height, one = 1, words = [] }: Props) {
  const all = drawingOf(marks, { width, height, one, words }), count = all.reduce((sum, { strokes }) => sum + strokes.length, 0), each = Math.min(A_LINE_S, ALL_OF_IT_S / Math.max(1, count))
  return (
    <svg className="drawn" xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${width} ${height}`} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {all.map(({ strokes, label }, i) => {
        const before = all.slice(0, i).reduce((sum, { strokes: { length } }) => sum + length, 0)
        const lines = strokes.map(({ d, is, high, color = LIT, from }, j) => {
          const when = { '--at': `${(before + j) * each}s`, '--for': `${each * 1.5}s` } as CSSProperties, scale = from?.scale ?? 1, thick = (PEN * one) / scale
          return (
            <g key={j} {...(from && { transform: `translate(${from.x} ${from.y}) scale(${from.scale})` })}>
              {is === 'fill' && <path className="fades" style={when} d={d} fill={color} stroke={EDGE} strokeWidth={thick * 0.5} />}
              {is === 'wash' && <path className="draws" style={when} pathLength={1} d={d} stroke={color} strokeWidth={high} strokeOpacity={0.42} strokeLinecap="butt" />}
              {is === 'line' && <><path className="draws" style={when} pathLength={1} d={d} stroke={EDGE} strokeWidth={thick * 1.75} /><path className="draws" style={when} pathLength={1} d={d} stroke={color} strokeWidth={thick} /></>}
              {is !== 'fill' && <circle className="pen" style={{ ...when, offsetPath: `path("${d}")` }} r={thick * 1.7} fill={color} stroke={EDGE} strokeWidth={thick * 0.6} opacity={0} />}
            </g>
          )
        })
        return <g key={i}>{lines}{label && <Said {...label} one={one} at={(before + strokes.length) * each} />}</g>
      })}
    </svg>
  )
}

/** A number in a dot, or a word or two on a strip. */
function Said({ x, y, words, isDot, color = LIT, one, at }: Label & { one: number; at: number }) {
  const size = 17 * one, wide = isDot ? DOT * 2 * one : (words.length * 9.2 + 24) * one, high = DOT * 2 * one
  return (
    <g className="fades" style={{ '--at': `${at}s`, '--for': '0.2s' } as CSSProperties}>
      <rect x={x - wide / 2} y={y - high / 2} width={wide} height={high} rx={high / 2} fill={color} stroke={EDGE} strokeWidth={2 * one} />
      <text x={x} y={y + size * 0.35} textAnchor="middle" fontSize={size} fontWeight={700} fontFamily="'Google Sans Flex Variable', system-ui, sans-serif" fill="#14151a">{words}</text>
    </g>
  )
}

/** A picture and what's drawn on it, as one picture to keep. */
export async function asPicture({ picture, width, height, one, marks }: { picture: string; width: number; height: number; one: number; marks: Placed[] }): Promise<Blob> {
  const place = document.createElement('div'), root = createRoot(place)
  // Asked for while something else is being drawn, React would do this one later, and there'd be nothing yet.
  await new Promise((go) => { setTimeout(go) })
  flushSync(() => root.render(<Drawn marks={marks} width={width} height={height} one={one} />))
  const lines = place.firstElementChild!
  lines.setAttribute('width', String(width))
  lines.setAttribute('height', String(height))
  const drawing = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(lines))}`
  root.unmount()
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!
  Object.assign(canvas, { width, height })
  for (const from of [picture, drawing]) { const it = new Image(); it.src = from; await it.decode(); pen.drawImage(it, 0, 0, width, height) }
  return new Promise((made, failed) => { canvas.toBlob((bytes) => (bytes ? made(bytes) : failed(new Error('no picture')))) })
}
