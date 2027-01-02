// What a calendar takes for a new thing, for another time of one that's in there, and for a yes or a no to somebody who asks. Each by the clock on their wall, and the zone beside it.
// Tried with Google in the test account: context/tools/apps/put-and-move.mjs. Outlook is as Microsoft writes it down.
import type { CalendarApp } from '@kakite/core/day/event'
import { partsNow } from '@kakite/core/zones'
import type { InviteSays } from '@kakite/core/inbox/thread'
import type { Asked } from '../apps/as-it-is.ts'

const DAY_MS = 86_400_000
type Times = { start: Date; end: Date; zone: string }
type Writes = {
  /** Google would write to everybody in it and add a video call, unless it's told not to. */
  creates: (its: { title: string; start: string; end: string; zone: string }) => Asked
  /** Over the whole day. `next` is the day after it, where it ends. */
  createsOn: (its: { title: string; day: string; next: string; zone: string }) => Asked
  /** `tells`: somebody else is in it, and hears of it. */
  moves: (its: { id: string; inside: string; start: string; end: string; zone: string; tells: boolean }) => Asked
  /** Whether they come. Whoever asked them hears of it. */
  says: (its: { id: string; inside: string; says: InviteSays }) => Asked
}
const GOOGLES: Record<InviteSays, string> = { yes: 'accepted', no: 'declined', maybe: 'tentative' }
const WRITES: Record<CalendarApp, Writes> = {
  googlecalendar: {
    creates: ({ title, start, end, zone }) => ({
      name: 'GOOGLECALENDAR_CREATE_EVENT',
      args: {
        calendar_id: 'primary',
        summary: title,
        start_datetime: start,
        end_datetime: end,
        timezone: zone,
        send_updates: 'none',
        create_meeting_room: false,
        // Otherwise they stand in it as their own guest.
        exclude_organizer: true,
      },
    }),
    createsOn: ({ title, day, next }) => ({
      name: 'GOOGLECALENDAR_CREATE_EVENT',
      args: {
        calendar_id: 'primary',
        summary: title,
        start_date: day,
        end_date: next,
        send_updates: 'none',
        create_meeting_room: false,
        exclude_organizer: true,
      },
    }),
    moves: ({ id, inside, start, end, zone, tells }) => ({
      name: 'GOOGLECALENDAR_PATCH_EVENT',
      args: {
        calendar_id: inside,
        event_id: id,
        start_time: start,
        end_time: end,
        timezone: zone,
        send_updates: tells ? 'all' : 'none',
      },
    }),
    says: ({ id, inside, says }) => ({
      name: 'GOOGLECALENDAR_PATCH_EVENT',
      args: { calendar_id: inside, event_id: id, rsvp_response: GOOGLES[says], send_updates: 'all' },
    }),
  },
  outlook: {
    creates: ({ title, start, end, zone }) => ({
      name: 'OUTLOOK_CALENDAR_CREATE_EVENT',
      args: { subject: title, start_datetime: start, end_datetime: end, time_zone: zone },
    }),
    createsOn: ({ title, day, next, zone }) => ({
      name: 'OUTLOOK_CALENDAR_CREATE_EVENT',
      args: {
        subject: title,
        start_datetime: `${day}T00:00:00`,
        end_datetime: `${next}T00:00:00`,
        time_zone: zone,
        is_all_day: true,
      },
    }),
    moves: ({ id, start, end, zone }) => ({
      name: 'OUTLOOK_UPDATE_CALENDAR_EVENT',
      args: { event_id: id, start_datetime: start, end_datetime: end, time_zone: zone },
    }),
    says: ({ id, says }) =>
      says === 'no'
        ? { name: 'OUTLOOK_DECLINE_EVENT', args: { event_id: id, send_response: true } }
        : {
            name: 'OUTLOOK_ACCEPT_EVENT',
            args: { event_id: id, response_type: says === 'yes' ? 'accept' : 'tentative', send_response: true },
          },
  },
}
const onTheWall = ({ start, end, zone }: Times) => {
  const [from, until] = [start, end].map((one) => new Date(partsNow(one, zone)).toISOString().slice(0, 19))
  return { start: from!, end: until!, zone }
}
export const createsIn = (app: CalendarApp, { title, ...times }: Times & { title: string }) =>
  WRITES[app].creates({ title, ...onTheWall(times) })
/** "2027-01-03", with no hour. */
export const createsOn = (app: CalendarApp, { day, ...its }: { title: string; day: string; zone: string }) =>
  WRITES[app].createsOn({ ...its, day, next: new Date(Date.parse(day) + DAY_MS).toISOString().slice(0, 10) })
export const movesTo = (
  app: CalendarApp,
  { id, inside, tells, ...times }: Times & { id: string; inside: string; tells: boolean },
) => WRITES[app].moves({ id, inside, tells, ...onTheWall(times) })
/** `id`: one thing, or what all of a series have in common. */
export const answersIn = (app: CalendarApp, its: { id: string; inside: string; says: InviteSays }) =>
  WRITES[app].says(its)
/** What a step says to an invitation, whoever asked for that step. */
export function answerOf(name: string, args: Record<string, unknown>): InviteSays | undefined {
  if (name === 'OUTLOOK_DECLINE_EVENT') return 'no'
  if (name === 'OUTLOOK_ACCEPT_EVENT') return args.response_type === 'tentative' ? 'maybe' : 'yes'
  const googles =
    name === 'GOOGLECALENDAR_PATCH_EVENT' && Object.entries(GOOGLES).find(([, its]) => its === args.rsvp_response)
  return googles ? (googles[0] as InviteSays) : undefined
}
/** What belongs to that answer, and says nothing to whoever sees its card. */
export const OF_AN_ANSWER = ['calendar_id', 'rsvp_response', 'response_type', 'send_response']
