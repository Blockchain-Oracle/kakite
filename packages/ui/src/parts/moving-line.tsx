import type { Turn } from '@kakite/core/signing/turn'
import { useEffect, useRef } from 'react'

const points = 26,
  width = 200,
  middle = 13,
  highest = 11
const fullSpeed = 3
const readingLevel = 0.45
/** This many frames without a new measurement, and the hands are still. */
const stillAfter = 12

const x = (i: number) => (i / (points - 1)) * (width - 4) + 2

/** The line under your picture: how much your hands really move. While it reads, a small steady wave. */
export function Movement({ turn, reads = false }: { turn: { moves: Readonly<Turn['moves']> }; reads?: boolean }) {
  const path = useRef<SVGPathElement>(null)
  useEffect(() => {
    const wave = Array<number>(points).fill(0)
    let frame = 0,
      phase = 0,
      seen = 0,
      quiet = 0
    function draw() {
      frame = requestAnimationFrame(draw)
      const { moves } = turn
      quiet = moves.length === seen ? quiet + 1 : 0
      seen = moves.length
      const level = reads ? readingLevel : quiet > stillAfter ? 0 : Math.min(1, (moves.at(-1) ?? 0) / fullSpeed)
      const before = wave.at(-1)!
      wave.push(before + (level - before) * 0.35)
      wave.shift()
      phase += 0.22
      const y = (i: number) => middle + Math.sin(i * 1.15 - phase) * wave[i]! * highest
      let line = `M${x(0)} ${y(0)}`
      for (let i = 1; i < points; i++)
        line += `Q${x(i - 1)} ${y(i - 1)} ${(x(i - 1) + x(i)) / 2} ${(y(i - 1) + y(i)) / 2}`
      path.current?.setAttribute('d', line)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [turn, reads])
  return (
    <svg className="hand-movement" viewBox={`0 0 ${width} 26`} preserveAspectRatio="none" aria-hidden>
      <path ref={path} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
