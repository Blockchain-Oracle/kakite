// An event as a calendar gives it, laid out over the days it's on. A trip is there on every one of its days.
import { EVENT_MINUTES } from '../constants/doing.ts'
import { type Days, dayAfter } from '../memory/days.ts'
import { dayOf } from '../memory/find.ts'
import type { Planned } from './contract.ts'

export type CalendarEvent = { id: string; title: string; /** In milliseconds. */ from: number; to: number; isAllDay: boolean; place?: string | null; isOthers: boolean }

const two = (many: number) => String(many).padStart(2, '0')
const timeOf = (at: number) => {
  const date = new Date(at)
  return `${two(date.getHours())}:${two(date.getMinutes())}`
}

/** The first first, and on one day whatever takes all of it on top. */
export const onItsDays = (events: readonly CalendarEvent[], within: Days): Planned[] =>
  events
    .flatMap(({ id, title, from, to, isAllDay, place, isOthers }): Planned[] => {
      const [first, last] = [dayOf(from), dayOf(Math.max(from, to - 1))]
      const all: Planned[] = []
      for (let day = first < within.from ? within.from : first; day <= last && day <= within.to; day = dayAfter(day, 1))
        all.push({ id, title: title.trim(), day, time: isAllDay || day !== first ? undefined : timeOf(from), until: isAllDay || day !== last || to === from ? undefined : timeOf(to), place: place?.trim() || undefined, isOthers })
      return all
    })
    .toSorted((a, b) => a.day.localeCompare(b.day) || (a.time ?? '').localeCompare(b.time ?? ''))

/** What's still to come today, without the holidays: those aren't something to be at. */
export const stillToday = (planned: readonly Planned[], now: string) => planned.filter(({ day, time, until, isOthers }) => !isOthers && day === now.slice(0, 10) && ((until ?? time ?? '24:00') > now.slice(11)))

/** A call begins a little early or a little late. */
const ABOUT_NOW_MINUTES = 10
/** The one that's on now. At five to ten the one at ten is meant, not the one that's ending. */
export function onNow(planned: readonly Planned[], now: string): Planned | undefined {
  const at = minutesIn(now.slice(11))
  const away = ({ time = '' }: Planned) => Math.abs(minutesIn(time) - at)
  return planned
    .filter(({ day, time, until, isOthers }) => {
      if (isOthers || !time || day !== now.slice(0, 10)) return false
      const from = minutesIn(time)
      return at >= from - ABOUT_NOW_MINUTES && at <= (until ? minutesIn(until) : from + EVENT_MINUTES) + ABOUT_NOW_MINUTES
    })
    .toSorted((a, b) => away(a) - away(b))[0]
}

const minutesIn = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
/** What's already on at that time. Something that takes a whole day, or is only a holiday, is in nobody's way. */
export function onThen(planned: readonly Planned[], { time, minutes }: { time: string; minutes?: number | null }): Planned | undefined {
  const from = minutesIn(time)
  const to = from + (minutes ?? EVENT_MINUTES)
  return planned.find((one) => {
    if (!one.time || one.isOthers) return false
    const begins = minutesIn(one.time)
    // One that goes on past midnight has no end on this day.
    const ends = one.until ? minutesIn(one.until) : 24 * 60
    return begins < to && Math.max(ends, begins + 1) > from
  })
}
