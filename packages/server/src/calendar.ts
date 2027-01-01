import { CALENDAR, type CalendarReading, type CalendarWindow, type Landmark } from '@kakite/core/apps/calendar'
import { z } from 'zod'
import { oneOf, type Connected } from './apps/connected.ts'
import { runIn } from './apps/asking-them.ts'

const listEvents = 'GOOGLECALENDAR_EVENTS_LIST_ALL_CALENDARS'
const titleLimit = 140
const date = z.union([z.iso.date(), z.iso.datetime({ offset: true })])
const when = z.union([date, z.object({ date }), z.object({ dateTime: date })])
const event = z.object({
  summary: z.string().trim().min(1),
  start: when,
  end: when.optional(),
  status: z.string().optional(),
  recurringEventId: z.string().optional(),
  attendees: z.array(z.object({ self: z.boolean().optional(), responseStatus: z.string().optional() })).optional(),
})
const response = z.object({
  events: z.array(z.unknown()),
  bounded_outcome: z.object({ complete: z.boolean().optional() }).optional(),
  errors_by_calendar: z.record(z.string(), z.unknown()).nullish(),
})
const at = (value: z.infer<typeof when>) =>
  typeof value === 'string' ? value : 'date' in value ? value.date : value.dateTime

export function calendarReading(data: unknown): CalendarReading {
  const parsed = response.safeParse(data)
  if (!parsed.success) return { events: [], partial: true }
  const { events: rows, bounded_outcome, errors_by_calendar } = parsed.data
  const events: Landmark[] = []
  let partial = bounded_outcome?.complete === false || Object.keys(errors_by_calendar ?? {}).length > 0
  for (const row of rows) {
    const item = event.safeParse(row && typeof row === 'object' && 'event' in row ? row.event : row)
    if (!item.success) {
      partial = true
      continue
    }
    const { status, summary, start, end, attendees, recurringEventId } = item.data
    if (status === 'cancelled' || attendees?.some((person) => person.self && person.responseStatus === 'declined'))
      continue
    events.push({
      title: summary.slice(0, titleLimit),
      start: at(start),
      ...(end && { end: at(end) }),
      ...(recurringEventId && { repeats: true }),
    })
  }
  return { events, ...(partial && { partial }) }
}

function allowed(one: Connected | undefined, window: CalendarWindow): one is Connected {
  return (
    !!one &&
    one.id === window.id &&
    one.n === window.n &&
    one.app === CALENDAR &&
    !one.isOwn &&
    one.works &&
    !!one.account &&
    one.may.reads === 'always' &&
    (one.expires === undefined || one.expires > Date.now())
  )
}

// This fixed read never goes to the model, the jobs log, or the saved list.
// Recheck the signed-in account and permissions before returning a slow answer.
export async function calendarFor(person: string, window: CalendarWindow): Promise<CalendarReading> {
  const one = await oneOf(person, window.id)
  if (!allowed(one, window)) return { events: [] }
  const result = await runIn(person, one, listEvents, {
    time_min: window.from,
    time_max: window.until,
    single_events: true,
    response_detail: 'full',
  })
  if (!result.worked) return { events: [], partial: true }
  const latest = await oneOf(person, window.id)
  if (!allowed(latest, window) || one.account !== latest.account) return { events: [] }
  return calendarReading(result.data)
}
