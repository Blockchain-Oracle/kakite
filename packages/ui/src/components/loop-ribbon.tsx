import { layRibbon } from '../ribbon/geometry'
import { RibbonShape } from './ribbon'

const SCENE = { width: 800, height: 600 }
// Two hands at the bottom corners. The line from the left runs up into a loop and over itself to the right.
const ribbon = layRibbon({
  path: 'M70 640 C 60 500 130 400 270 412 C 420 426 640 520 698 356 C 742 226 620 130 520 196 C 418 264 470 420 590 482 C 670 524 726 560 732 640',
  thin: 7,
  thick: 50,
  grow: [0.08, 0.34],
  shrink: [0.7, 0.94],
})

/** Cream on green whatever the page's colours are. Goes on the panel the ribbon sits in. */
export const ON_GREEN = { '--ribbon': 'var(--color-cream)', '--page': 'var(--color-green)', '--focus': 'var(--color-cream)' } as React.CSSProperties

export function LoopRibbon({ id, className }: { id: string; className: string }) {
  return (
    <svg viewBox={`0 0 ${SCENE.width} ${SCENE.height}`} preserveAspectRatio="xMaxYMax slice" aria-hidden className={className}>
      <RibbonShape id={id} ribbon={ribbon} thin={7} edge={3} thick={50} over={[0.68, 1]} />
    </svg>
  )
}
