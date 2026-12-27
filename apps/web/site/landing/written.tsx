import type { ReactNode, Ref } from 'react'
import { LINE, linePath } from '@app/ui/signing/hand-line'
import { type FilmName, FILMS } from './films'
import { HAND_TRACKS } from './hand-tracks'
import type { Beat } from './show'

const rise = (heights: readonly number[]) => linePath(heights.map((height) => height / 99))

type WrittenProps = { film: FilmName; beat: Beat; line?: Ref<HTMLDivElement> | undefined; children?: ReactNode; className?: string }

/** Where the words will be. While she signs, her two hands draw a line here; then the line is read into words. */
export function Written({ film, beat, line, children, className = '' }: WrittenProps) {
  const { main, other } = HAND_TRACKS[film]
  return (
    <div ref={line} data-beat={beat} className={`written ${className}`}>
      <svg viewBox={`0 0 ${LINE.width} ${LINE.height}`} preserveAspectRatio="none" aria-hidden className="written-line">
        <path d={rise(other)} className="stroke-stroke-quiet" />
        <path d={rise(main)} className="stroke-stroke" />
      </svg>
      <span aria-hidden className="written-pen" />
      <div lang="en" className="written-words">
        {children ?? FILMS[film]}
      </div>
    </div>
  )
}
