// A few days in Google Calendar. What it really answers was tried: context/tools/apps/calendar-look.mjs.
import type { Who } from '@kakite/core/inbox/thread'
import { z } from 'zod'
import type { Found, Reader } from './reader.ts'

const Somebody = z.object({
    email: z.string().optional(),
    displayName: z.string().optional(),
    self: z.boolean().optional(),
  }),
  Moment = z.union([z.object({ dateTime: z.iso.datetime({ offset: true }) }), z.object({ date: z.iso.date() })]),
  One = z.object({
    id: z.string(),
    summary: z.string().optional(),
    start: Moment,
    end: Moment,
    status: z.string().optional(),
    transparency: z.string().optional(),
    eventType: z.string().optional(),
    location: z.string().optional(),
    recurringEventId: z.string().optional(),
    created: z.string().optional(),
    guestsCanModify: z.boolean().optional(),
    organizer: Somebody.optional(),
    attendees: z
      .array(Somebody.extend({ responseStatus: z.string().optional(), resource: z.boolean().optional() }))
      .default([]),
  }),
  Row = z.object({ event: One, source_calendar_id: z.string().optional() }),
  Said = z.object({
    events: z.array(z.unknown()),
    bounded_outcome: z.object({ complete: z.boolean().optional() }).nullish(),
    errors_by_calendar: z.record(z.string(), z.unknown()).nullish(),
  }),
  Calendar = z.object({
    id: z.string(),
    summary: z.string().optional(),
    summaryOverride: z.string().optional(),
    primary: z.boolean().optional(),
    selected: z.boolean().optional(),
  }),
  Calendars = z.object({ calendars: z.array(Calendar) })
type Calendar = z.infer<typeof Calendar>

const LIST = 'GOOGLECALENDAR_LIST_CALENDARS',
  EVENTS = 'GOOGLECALENDAR_EVENTS_LIST_ALL_CALENDARS',
  /** Google keeps the holidays of a country and the birthdays of their friends in calendars of its own. */
  IS_PUBLIC = /#(?:holiday|contacts|weather)@group\.v\.calendar\.google\.com$|^addressbook#/,
  /** One that several share has an address like this. Any other is the whole calendar of somebody else. */
  IS_A_GROUP = /@(?:group|import)\.calendar\.google\.com$/
const whenOf = (one: z.infer<typeof Moment>) => ('date' in one ? one.date : one.dateTime)
const whoIs = ({ email, displayName }: z.infer<typeof Somebody>): Who => ({
  name: displayName || email || '',
  ...(email && { address: email.toLowerCase() }),
})

/** What's ticked there is what they look at themselves, so that's what counts. Never the calendar of a colleague they only look into. */
const counts = ({ id, primary, selected }: Calendar) =>
  primary === true || (selected === true && (IS_A_GROUP.test(id) || IS_PUBLIC.test(id)))

/** `calendars`: nothing when Google didn't say which there are. Then it can't be sure. */
export function eventsFrom(said: unknown, calendars?: readonly Calendar[]): Found {
  const read = Said.safeParse(said)
  if (!read.success) return { events: [], partial: true }
  const { events: rows, bounded_outcome: outcome, errors_by_calendar: errors } = read.data,
    byId = calendars && new Map(calendars.map((one) => [one.id, one])),
    events: Found['events'] = []
  let isPartial =
    !byId ||
    outcome?.complete === false ||
    Object.keys(errors ?? {}).some((id) => !byId.has(id) || counts(byId.get(id)!))
  for (const row of rows) {
    const one = Row.safeParse(row)
    if (!one.success) {
      isPartial = true
      continue
    }
    const { event, source_calendar_id: inside = '' } = one.data,
      calendar = byId?.get(inside),
      me = event.attendees.find(({ self }) => self),
      others = event.attendees.filter((its) => !its.self && !its.resource && its.responseStatus !== 'declined')
    if (calendar && !counts(calendar)) continue
    if (event.status === 'cancelled' || me?.responseStatus === 'declined') continue
    // Where they work that day. It's no appointment.
    if (event.eventType === 'workingLocation') continue
    const isPublic = IS_PUBLIC.test(inside) || event.eventType === 'birthday',
      isMine = !event.organizer || event.organizer.self === true || IS_A_GROUP.test(event.organizer.email ?? ''),
      title = event.summary?.trim(),
      where = event.location?.trim(),
      name = calendar && !calendar.primary && (calendar.summaryOverride ?? calendar.summary)
    events.push({
      id: event.id,
      start: whenOf(event.start),
      end: whenOf(event.end),
      ...(inside && { inside }),
      ...(title && { title }),
      ...(where && { where }),
      ...(others.length && { who: others.map(whoIs) }),
      ...(!isMine && me && { from: whoIs(event.organizer!) }),
      ...(event.created && { askedAt: event.created }),
      ...(me?.responseStatus === 'needsAction' && { says: 'waits' as const }),
      ...(me?.responseStatus === 'tentative' && { says: 'maybe' as const }),
      ...(event.transparency === 'transparent' && { isFree: true as const }),
      ...(isPublic && { isPublic: true as const }),
      ...(name && !isPublic && { calendar: name }),
      ...(event.recurringEventId && { series: event.recurringEventId }),
      ...((isMine || event.guestsCanModify) && !isPublic && { isTheirs: true as const }),
    })
  }
  return { events, ...(isPartial && { partial: true }) }
}

export const google: Reader = async ({ from, until }, run) => {
  const [said, calendars] = await Promise.all([
    run({ name: EVENTS, args: { time_min: from, time_max: until, single_events: true, response_detail: 'full' } }),
    // Without this one it can still say what there is, and only isn't sure any more.
    run({ name: LIST, args: {} }).then(
      (its) => Calendars.safeParse(its).data?.calendars,
      () => undefined,
    ),
  ])
  return eventsFrom(said, calendars)
}
