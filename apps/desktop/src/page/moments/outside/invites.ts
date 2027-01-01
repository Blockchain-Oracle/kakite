// Somebody asks them to come to something, and that waits between the letters. The same Tuesday as in the prototype.
import type { Event } from '@kakite/core/day/event'
import { SAID_TO_IT } from '@kakite/core/day/invite-answers'
import type { InviteSays } from '@kakite/core/inbox/thread'
import type { Job, Step } from '@kakite/core/kept/job'
import { CALENDAR, on } from './days.ts'
import { ago, card, type Facts } from './facts.ts'
import { GMAIL, SAM_ASKS, waits } from './inbox.ts'

const TUE = '2027-01-05',
  PRIYA = { name: 'Priya Shah', address: 'priya@example.com' },
  IN_CALENDAR = { app: 'Google Calendar', logo: 'googlecalendar', at: CALENDAR.id },
  asks = (title: string, from: string, until: string, more: Partial<Event> = {}, day = TUE) =>
    on(day, title, from, until, { says: 'waits', from: PRIYA, askedAt: ago(60 * 24 * 3), ...more }),
  TUESDAY = [on(TUE, 'Dentist', '09:00', '11:30'), on(TUE, 'Drawing', '15:00', '18:00')]
export const LUNCH = [...TUESDAY, asks('Lunch with the whole team', '12:30', '14:00')]
export const /** They have something then. */ TAKEN = [
    ...TUESDAY,
    on(TUE, 'Call with Maya', '12:00', '13:00', { who: [{ name: 'Maya Cole' }] }),
    asks('Lunch with the whole team', '12:30', '14:00'),
  ],
  /** She took another hour for it. */ MOVED = [
    ...TUESDAY,
    asks('Lunch with the whole team', '13:30', '15:00', { id: LUNCH.at(-1)!.id }),
  ],
  /** And called it off. */ OFF = TUESDAY,
  /** Every week, with somebody else, and somewhere. */ AGAIN = [
    ...TUESDAY,
    ...['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26'].map((day) =>
      asks(
        'Drawing circle',
        '19:00',
        '20:30',
        { series: 'circle', who: [PRIYA, { name: 'Sam Bello', address: 'sam@example.com' }], where: 'Café Neo' },
        day,
      ),
    ),
  ]

/** Who waits that evening: Priya in the calendar, and Sam in Slack. */
export const invited = (events: readonly Event[], more: Partial<Facts> = {}) =>
  waits([SAM_ASKS], { day: () => ({ events: [...events] }), ...more })

/** What that calendar says from now on. */
export const inCalendar = (events: readonly Event[]) => invited(events).server!

/** What comes of their answer: it goes to her, out of that calendar. */
export function saysIt(says: InviteSays): Partial<Facts> {
  const answer = card(SAID_TO_IT[says], {
      to: [PRIYA],
      ...IN_CALENDAR,
      asked: 'Lunch with the whole team, Tuesday at half past twelve.',
      fixed: true,
    }),
    step: Step = {
      ...IN_CALENDAR,
      id: 'invite-says',
      says: 'Answer Priya Shah',
      stands: 'waits',
      card: answer.id,
    }
  return { cards: [answer], does: { steps: [step] } }
}
/** In words of their own it's an email. */
export function asksHer(words: string): Partial<Facts> {
  const mail = card(words, { to: [PRIYA], about: 'Lunch with the whole team' }),
    step: Step = {
      app: 'Gmail',
      logo: 'gmail',
      at: GMAIL.id,
      id: 'invite-says',
      says: 'Write to Priya Shah',
      stands: 'waits',
      card: mail.id,
    }
  return { cards: [mail], does: { steps: [step] } }
}
/** Nothing went out, and it says why. */
export const wentElse = (says: string): Partial<Facts> => ({
  does: { stands: 'done', says, steps: [] } satisfies Partial<Job>,
})
