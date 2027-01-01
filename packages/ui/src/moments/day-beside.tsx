// Under what somebody wrote: that day of theirs, and whether they're free then. It's there without being asked for, so it says nothing it doesn't know.
import type { Thread } from '@kakite/core/inbox/thread'
import { DayStrip } from '../parts/day-strip.tsx'
import { useDayOf } from '../use/day-of.ts'

export function DayBeside({ thread }: { thread: Thread }) {
  const its = useDayOf(thread)
  if (!its) return null
  const { about, strip, told, isFree, app, isLooking } = its
  return (
    <div className="day-beside" aria-busy={isLooking}>
      <DayStrip strip={strip} says={about} told={told} app={app} isFree={isFree} />
    </div>
  )
}
