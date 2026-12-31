// The line that moves with everything there is to hear. So it can be seen that it hears, before anybody has said a word.
import type { Talk } from '@kakite/core/talk/talk'
import { useEffect, useRef } from 'react'

const WIDTH = 800,
  MIDDLE = 30,
  HIGHEST = 26,
  POINTS = 48,
  /** Never quite still, or it looks like it has stopped. */ LEAST = 0.05,
  FOLLOWS = 0.18,
  RUNS = 0.09
const x = (i: number) => 3 + (i / (POINTS - 1)) * (WIDTH - 6)

export function RoomLine({ talk, className }: { talk: Talk; className: string }) {
  const path = useRef<SVGPathElement>(null)
  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0,
      phase = 0,
      loud = LEAST
    const draw = () => {
      frame = requestAnimationFrame(draw)
      loud += (Math.max(LEAST, talk.level() ?? 0) - loud) * FOLLOWS
      if (!calm.matches) phase += RUNS
      const y = (i: number) => {
        // Largest in the middle, and tied down at both ends.
        const at = i / (POINTS - 1),
          ends = Math.sin(at * Math.PI)
        return (
          MIDDLE + ends * loud * HIGHEST * (Math.sin(i * 0.55 - phase) * 0.7 + Math.sin(i * 0.23 + phase * 0.6) * 0.3)
        )
      }
      let line = `M${x(0)} ${y(0)}`
      for (let i = 1; i < POINTS; i += 1)
        line += `Q${x(i - 1)} ${y(i - 1)} ${(x(i - 1) + x(i)) / 2} ${(y(i - 1) + y(i)) / 2}`
      path.current?.setAttribute('d', line)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [talk])
  return (
    <svg className={`room-line ${className}`} viewBox={`0 0 ${WIDTH} 60`} preserveAspectRatio="none" aria-hidden>
      <path ref={path} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
