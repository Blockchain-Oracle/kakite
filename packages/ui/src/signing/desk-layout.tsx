import type { ReactNode } from 'react'

type DeskLayoutProps = {
  /** The picture. Always on the left, or on top on a phone. */
  picture: ReactNode
  /** The key for this job. On a phone it stays under the thumb. */
  bar?: ReactNode
  /** Smaller choices beside the key. */
  extras?: ReactNode
  notes?: ReactNode
  /** What you read. Always on the right, or under the picture. */
  paper: ReactNode
  /** The sheet scrolls inside itself, so whoever is signing never leaves the screen. A live one grows on a small phone instead of squeezing the words out. */
  isFixed?: boolean
}

/**
 * Every job is laid out like this: someone signing on the left, the words on the right, and nothing swaps places.
 * On a laptop the sheet reaches the foot of the window. `--bar` is how much of a phone's screen the bar covers, for keys on the sheet that stay in sight.
 */
export const DeskLayout = ({ picture, bar, extras, notes, paper, isFixed = false }: DeskLayoutProps) => (
  <div className={`flex flex-col gap-4 max-lg:[--bar:6rem] lg:grid lg:min-h-0 ${isFixed ? 'h-[calc(100dvh-4rem-var(--above))] min-h-[34rem] max-lg:-mb-4 max-lg:has-data-live:h-auto max-lg:has-data-live:min-h-[max(34rem,calc(100dvh-4rem-var(--above)))] lg:h-auto' : 'min-h-[calc(100dvh-4rem-var(--above))] max-lg:-mb-4'} lg:grid-cols-[minmax(0,1.24fr)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-6`}>
    <div className="min-w-0">{picture}</div>
    <div className={`min-w-0 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:grid lg:min-h-[clamp(36rem,calc(100dvh-7.5rem-var(--above)),58rem)] lg:grid-cols-[minmax(0,1fr)] ${isFixed ? 'relative flex min-h-0 grow *:grow max-lg:has-data-live:min-h-fit' : ''}`}>{paper}</div>
    <div className="contents lg:col-start-1 lg:flex lg:min-h-16 lg:flex-wrap lg:items-center lg:gap-3 lg:pt-1">
      {bar && (
        <div className="max-lg:thumb-rest max-lg:z-10 max-lg:order-last">
          {bar}
        </div>
      )}
      {extras && <div data-extras className="flex min-w-0 flex-wrap items-center gap-3 empty:hidden max-lg:justify-center lg:grow">{extras}</div>}
    </div>
    <div className="flex min-w-0 flex-wrap items-center gap-x-5 text-small text-ink-quiet empty:hidden max-lg:justify-center lg:col-start-1">{notes}</div>
  </div>
)
