// A few days in Outlook. As Microsoft writes it down, and not tried yet.
import type { Who } from '@kakite/core/inbox/thread'
import { z } from 'zod'
import { objects } from '../apps/what-came-back.ts'
import type { Found, Reader } from './reader.ts'

const Somebody = z.object({
    emailAddress: z.object({ name: z.string().nullish(), address: z.string().nullish() }),
    type: z.string().nullish(),
    status: z.object({ response: z.string().nullish() }).nullish(),
  }),
  Moment = z.object({ dateTime: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/) }),
  One = z.object({
    id: z.string(),
    subject: z.string().nullish(),
    start: Moment,
    end: Moment,
    isAllDay: z.boolean().nullish(),
    isCancelled: z.boolean().nullish(),
    isOrganizer: z.boolean().nullish(),
    showAs: z.string().nullish(),
    responseStatus: z.object({ response: z.string().nullish() }).nullish(),
    organizer: Somebody.nullish(),
    attendees: z.array(Somebody).nullish(),
    location: z.object({ displayName: z.string().nullish() }).nullish(),
    seriesMasterId: z.string().nullish(),
    createdDateTime: z.string().nullish(),
  })
const FIELDS = Object.keys(One.shape),
  /** More in a month than anybody has. With so many it can't be sure that it's all. */ MOST = 250,
  DOESNT_TAKE_TIME = new Set(['free', 'workingElsewhere'])
/** It's asked for in the time of Greenwich, and answers without saying so. */
const momentOf = ({ dateTime }: z.infer<typeof Moment>) => `${dateTime.slice(0, 19)}Z`,
  dayOf = ({ dateTime }: z.infer<typeof Moment>) => dateTime.slice(0, 10)
const whoIs = ({ emailAddress: { name, address } }: z.infer<typeof Somebody>): Who => ({
  name: name || address || '',
  ...(address && { address: address.toLowerCase() }),
})

export function eventsFrom(said: unknown, me: string | null): Found {
  const rows = [...objects(said)].filter((one) => 'start' in one && 'end' in one),
    events: Found['events'] = []
  let isPartial = rows.length >= MOST
  for (const row of rows) {
    const read = One.safeParse(row)
    if (!read.success) {
      isPartial = true
      continue
    }
    const one = read.data,
      answer = one.responseStatus?.response,
      isMe = ({ emailAddress: { address } }: z.infer<typeof Somebody>) =>
        me !== null && address?.toLowerCase() === me.toLowerCase(),
      others = (one.attendees ?? []).filter(
        (its) => !isMe(its) && its.type !== 'resource' && its.status?.response !== 'declined',
      ),
      title = one.subject?.trim(),
      where = one.location?.displayName?.trim()
    if (one.isCancelled || answer === 'declined') continue
    events.push({
      id: one.id,
      start: one.isAllDay ? dayOf(one.start) : momentOf(one.start),
      end: one.isAllDay ? dayOf(one.end) : momentOf(one.end),
      ...(title && { title }),
      ...(where && { where }),
      ...(others.length && { who: others.map(whoIs) }),
      ...(one.isOrganizer === false && one.organizer && { from: whoIs(one.organizer) }),
      ...(one.createdDateTime && { askedAt: one.createdDateTime }),
      ...(answer === 'notResponded' && { says: 'waits' as const }),
      ...((answer === 'tentativelyAccepted' || one.showAs === 'tentative') && { says: 'maybe' as const }),
      ...(DOESNT_TAKE_TIME.has(one.showAs ?? '') && { isFree: true as const }),
      ...(one.seriesMasterId && { series: one.seriesMasterId }),
      ...(one.isOrganizer !== false && { isTheirs: true as const }),
    })
  }
  return { events, ...(isPartial && { partial: true }) }
}

export const outlook: Reader = async ({ from, until }, run, me) =>
  eventsFrom(
    await run({
      name: 'OUTLOOK_GET_CALENDAR_VIEW',
      args: { start_datetime: from, end_datetime: until, timezone: 'UTC', top: MOST, select: FIELDS },
    }),
    me,
  )
