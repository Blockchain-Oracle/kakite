// Is somebody free then? Plain, and with a test for each of the cases people write to cal.com about: a note for the whole day, what's marked as free, and an invitation nobody answered take no time.
import { wholeDay, type Span } from './asked.ts'
import type { Event } from './event.ts'

export const isWholeDay = ({ start }: Pick<Event, 'start'>) => !start.includes('T')
/** When it is, for somebody in this zone. */
export const spanIn = (event: Pick<Event, 'start' | 'end'>, zone: string): Span =>
  isWholeDay(event)
    ? { from: wholeDay(event.start, zone).from, until: wholeDay(event.end, zone).from }
    : { from: Date.parse(event.start), until: Date.parse(event.end) }
/** Without the holidays and birthdays. Those are on the day, and nobody has them. */
export const isTheirsToDo = ({ isPublic }: Event) => !isPublic
export const takesTime = (event: Event) => isTheirsToDo(event) && !event.isFree && event.says !== 'waits'

/** A moment is in what begins right then, and not in what ends right then. */
export const meets = (one: Span, other: Span) =>
  other.until > other.from
    ? one.from < other.until && one.until > other.from
    : one.from <= other.from && one.until > other.from
const byStart = (zone: string) => (a: Event, b: Event) => {
  const [one, other] = [spanIn(a, zone), spanIn(b, zone)]
  return one.from - other.from || other.until - one.until
}
/** What's in that time, the first one first. */
export const eventsIn = (events: readonly Event[], span: Span, zone: string) =>
  events.filter((event) => meets(spanIn(event, zone), span)).toSorted(byStart(zone))
export const takenIn = (events: readonly Event[], span: Span, zone: string) =>
  eventsIn(events.filter(takesTime), span, zone)

/** The times in between, each at least that long. */
export function freeIn(events: readonly Event[], span: Span, zone: string, least = 0): Span[] {
  const free: Span[] = []
  let from = span.from
  for (const event of takenIn(events, span, zone)) {
    const its = spanIn(event, zone)
    if (its.from > from) free.push({ from, until: its.from })
    from = Math.max(from, its.until)
  }
  if (from < span.until) free.push({ from, until: span.until })
  return free.filter((one) => one.until - one.from >= least)
}
/** How long it stays free from then on, that day. */
export const freeUntil = (events: readonly Event[], from: number, until: number, zone: string) =>
  freeIn(events, { from, until }, zone)[0]?.until ?? from
