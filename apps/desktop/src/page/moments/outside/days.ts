// What's in their calendar that week, for “What do I have tomorrow?” The same days as in the prototype.
import type { Days, Event, ToDays } from '@kakite/core/day/event'
import type { Fault } from '@kakite/core/faults'
import { app, type Facts } from './facts.ts'

export const CALENDAR = app('Google Calendar', 'googlecalendar')
/** A little sooner than the letters, so whoever asks in there stands in front. */
const LOOKS_MS = 900
let many = 0
export const on = (day: string, title: string, from: string, until: string, more: Partial<Event> = {}): Event => ({
    id: `event-${++many}`,
    at: CALENDAR.id,
    app: 'googlecalendar',
    title,
    start: new Date(`${day}T${from}`).toISOString(),
    end: new Date(`${day}T${until}`).toISOString(),
    isTheirs: true,
    ...more,
  }),
  whole = (title: string, start: string, end: string, more: Partial<Event> = {}): Event => ({
    ...on(start, title, '00:00', '23:59', more),
    start,
    end,
  })
const THU = '2026-12-31',
  FRI = '2027-01-01',
  SAT = '2027-01-02'
export const WEEK = [
    on(THU, 'The new pictures', '10:00', '11:00', { who: [{ name: 'Priya Shah' }] }),
    on(THU, 'Lunch with Maya', '13:00', '14:30', { who: [{ name: 'Maya Cole' }], where: 'By the river' }),
    on(THU, 'Yoga', '18:00', '20:00'),
    whole('New Year’s Day', FRI, SAT, { isPublic: true }),
    on(FRI, 'Walk', '09:00', '11:00'),
    on(FRI, 'Cooking', '16:00', '19:00'),
    on(SAT, 'Market', '10:00', '13:00'),
    on(SAT, 'Tola’s birthday', '18:30', '23:00', { who: [{ name: 'Tola Ade' }], where: 'Her place' }),
  ],
  /** The same week, and on Saturday evening there's nothing. */
  FREE = [
    ...WEEK.filter(({ title }) => title !== 'Tola’s birthday'),
    on(SAT, 'Coffee with Tola', '14:00', '15:30', { who: [{ name: 'Tola Ade' }] }),
  ],
  /** Everything that's hard to draw: early, late, two at once, short, without a name, and not sure. */
  FULL = [
    on(THU, 'Flight to Abuja', '05:40', '07:00', { where: 'Terminal 2' }),
    on(THU, 'Stand-up', '09:00', '09:15', { who: ['Sam', 'Priya', 'Ken', 'Ada'].map((name) => ({ name })) }),
    on(THU, 'Planning', '11:00', '13:00'),
    on(THU, 'Dentist', '12:00', '13:00', { where: '14 Palm Street' }),
    on(THU, 'Drinks', '17:00', '19:00', { says: 'maybe', from: { name: 'Ken Ito' }, who: [{ name: 'Ken Ito' }] }),
    { ...on(THU, '', '20:00', '21:00'), title: '' },
    whole('Mum is here', '2026-12-30', '2027-01-03'),
  ]

export const OUTSIDE: Facts['mac'] = { here: () => ({ cursor: 'nowhere' as const, app: 'Slack', target: 'Slack' }) }
/** What a calendar says, as soon as it says something. */
export type Says = () => Days | Fault | Promise<Days>
export const days = (answer: Says, more: Partial<Facts> = {}): Partial<Facts> => ({
  apps: [CALENDAR],
  // In somebody's chat the same question would be for them.
  mac: OUTSIDE,
  ...more,
  server: {
    'POST /api/apps/calendar': async ({ from, until }: ToDays) => {
      await new Promise((next) => {
        setTimeout(next, LOOKS_MS)
      })
      const its = await answer()
      if (!('events' in its)) return its
      const isThen = ({ start, end }: Event) =>
        Date.parse(start) < Date.parse(until) && Date.parse(end) > Date.parse(from)
      return { ...its, events: its.events.filter(isThen) }
    },
  },
})
