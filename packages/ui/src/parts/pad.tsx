// Draw round something, with a mouse or a finger, to say what "this" is. A press on one spot means what's there.
import type { Box } from '@kakite/core/asking/seeing'
import { useRef, useState, type PointerEvent } from 'react'
import { Drawn } from './drawn.tsx'

/** So far apart are two points of a line, and so many it has at the most. */
const APART = 4,
  MOST_POINTS = 600
/** Smaller than this it was a press: that one thing. */
const A_PRESS = 10,
  ROUND_A_PRESS = 13

type Props = {
  width: number
  height: number
  /** How many of these units make one point on the screen. */ one?: number
  /** Two fingers are moving what's under it. */ isOff?: boolean
  drew: (path: string, box: Box) => void
}

export function Pad({ width, height, one = 1, isOff = false, drew }: Props) {
  const points = useRef<[number, number][]>([]),
    [path, setPath] = useState('')
  const add = ({ clientX, clientY, currentTarget }: PointerEvent) => {
    if (isOff) return
    const { left, top } = currentTarget.getBoundingClientRect(),
      x = (clientX - left) * one,
      y = (clientY - top) * one,
      last = points.current.at(-1)
    if (points.current.length >= MOST_POINTS || (last && Math.hypot(x - last[0], y - last[1]) < APART * one)) return
    points.current.push([x, y])
    setPath(points.current.map(([px, py], i) => `${i ? 'L' : 'M'}${Math.round(px)} ${Math.round(py)}`).join(''))
  }
  const done = () => {
    const xs = points.current.map(([x]) => x),
      ys = points.current.map(([, y]) => y),
      [first] = points.current
    if (!first || isOff) {
      points.current = []
      setPath('')
      return
    }
    let [x, y, wide, high] = [
        Math.min(...xs),
        Math.min(...ys),
        Math.max(...xs) - Math.min(...xs),
        Math.max(...ys) - Math.min(...ys),
      ],
      line = path
    if (wide < A_PRESS * one && high < A_PRESS * one) {
      const r = ROUND_A_PRESS * one
      ;[x, y, wide, high] = [first[0] - r, first[1] - r, r * 2, r * 2]
      line = `M${x} ${y + r}A${r} ${r} 0 1 1 ${x + wide} ${y + r}A${r} ${r} 0 1 1 ${x} ${y + r}`
    }
    points.current = []
    setPath('')
    drew(line, [x, y, wide, high])
  }
  return (
    <svg
      className="pad"
      onPointerDown={(down) => {
        if (!down.isPrimary) return
        down.currentTarget.setPointerCapture(down.pointerId)
        points.current = []
        add(down)
      }}
      onPointerMove={(moved) => {
        if (moved.isPrimary && moved.buttons) add(moved)
      }}
      onPointerUp={(up) => {
        if (up.isPrimary) done()
      }}
      onPointerCancel={() => {
        points.current = []
        setPath('')
      }}
    >
      {path && !isOff && (
        <g data-still="">
          <Drawn marks={[{ how: 'pen', path }]} width={width} height={height} one={one} />
        </g>
      )}
    </svg>
  )
}
