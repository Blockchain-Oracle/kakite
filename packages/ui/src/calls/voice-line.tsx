'use client'

import { useEffect, useRef } from 'react'
import { linePath } from '../signing/hand-line'

const BOX = { width: 400, height: 40 } as const
const POINTS = 56
const EVERY_MS = 45
const FOLLOW = 0.45
const FLAT = linePath(Array.from({ length: POINTS }, () => 0), BOX, 3)

type VoiceLineProps = { level: () => number | undefined; /** Our own voice is speaking for them. */ isYou?: boolean; className?: string }

/** The same line hands draw, drawn by a voice. It runs flat when nobody talks, so silence never looks like a fault. */
export function VoiceLine({ level, isYou = false, className = '' }: VoiceLineProps) {
  const path = useRef<SVGPathElement>(null)

  useEffect(() => {
    // It may stand in the small window, and a page nobody sees draws nothing. So it follows the window it's in.
    const view = path.current?.ownerDocument.defaultView
    if (!view) return
    const heights = Array.from({ length: POINTS }, () => 0)
    let height = 0
    let last = 0
    let frame = 0
    const draw = (now: number) => {
      frame = view.requestAnimationFrame(draw)
      if (now - last < EVERY_MS) return
      last = now
      height += ((level() ?? 0) - height) * FOLLOW
      heights.push(height)
      heights.shift()
      path.current?.setAttribute('d', linePath(heights, BOX, 3))
    }
    frame = view.requestAnimationFrame(draw)
    return () => view.cancelAnimationFrame(frame)
  }, [level])

  return (
    <svg viewBox={`0 0 ${BOX.width} ${BOX.height}`} preserveAspectRatio="none" aria-hidden className={`overflow-visible fill-none ${className}`}>
      <path ref={path} d={FLAT} vectorEffect="non-scaling-stroke" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className={`transition-[stroke] duration-200 ${isYou ? 'stroke-stroke' : 'stroke-ink'}`} />
    </svg>
  )
}
