import type { Turn } from '@kakite/core/signing/turn'
import { useEffect, useRef } from 'react'

const samples = 26
const fullSpeed = 3
export function Movement({ turn }: { turn: Pick<Turn, 'moves'> }) {
  const path = useRef<SVGPathElement>(null)
  useEffect(() => {
    let frame: number
    let lastLength = -1
    function draw() {
      frame = requestAnimationFrame(draw)
      const moves = turn.moves
      if (lastLength === moves.length) return
      lastLength = moves.length
      const levels = moves.slice(-samples)
      let line = 'M0 13'
      for (let i = 0; i < samples; i++) {
        const level = Math.min(1, (levels[i - samples + levels.length] ?? 0) / fullSpeed)
        line += ' L' + (i + 1) + ' ' + (13 + (i % 2 ? 1 : -1) * level * 11)
      }
      path.current?.setAttribute('d', line)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [turn])
  return (
    <svg className="hand-movement" viewBox={'0 0 ' + samples + ' 26'} preserveAspectRatio="none" aria-hidden>
      <path ref={path} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
