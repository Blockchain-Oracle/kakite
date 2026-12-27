import { linePath } from './hand-line'

const BOX = { width: 240, height: 24 } as const
const COLOURS = ['stroke-stroke-quiet', 'stroke-stroke'] as const

/** The line someone's hands drew for one sentence, small. No two sentences draw the same one. */
export function SmallLine({ lines, className = '' }: { lines: readonly (readonly number[])[]; className?: string }) {
  // Someone sitting far from the camera signs low in the picture. Their line is as lively as anyone's.
  const peak = Math.max(1, ...lines.flat())
  return (
  <svg viewBox={`0 0 ${BOX.width} ${BOX.height}`} preserveAspectRatio="none" aria-hidden className={`overflow-visible fill-none ${className}`}>
    {lines.map((line, i) => (
      <path key={i} d={linePath(line.map((height) => height / peak), BOX, 2)} vectorEffect="non-scaling-stroke" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={COLOURS[i]} />
    ))}
  </svg>
  )
}
