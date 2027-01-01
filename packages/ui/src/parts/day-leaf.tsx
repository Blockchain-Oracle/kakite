// A day, the way it hangs on a wall: the weekday in red and its number. For whatever stands in a calendar.
import { momentOf } from '@kakite/core/when'

export function DayLeaf({ when }: { /** "2027-01-02", or the moment. */ when: string }) {
  const at = momentOf(when)
  return (
    <span className="day-leaf" aria-hidden>
      <i>{at.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)}</i>
      <b>{at.getDate()}</b>
    </span>
  )
}
