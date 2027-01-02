// “When can I have lunch with Maya next week?”: a week with little room in it, and the question to her, which the rule puts on a card.
import type { Event } from '@kakite/core/day/event'
import type { Card } from '@kakite/core/cards/card'
import type { Step } from '@kakite/core/kept/job'
import type { Thing } from '@kakite/core/kept/thing'
import { CALENDAR, days, on, whole, type Says } from './days.ts'
import { ago, app, card, thing, type Facts } from './facts.ts'

const [MON, TUE, WED, THU, FRI] = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'] as const,
  ADDRESS = 'maya@example.com',
  GMAIL = app('Gmail', 'gmail')
export const MAYA_IS = (words = 'Maya', name = 'Maya Cole'): Thing =>
  thing('person', words, {
    name,
    at: [{ app: 'Gmail', key: 'gmail', address: ADDRESS, times: 4, last: ago(3000) }],
    from: { at: ago(4000), by: 'sent' },
  })
/** Tuesday at one, Thursday at half past twelve and Friday at one are free. */
export const NEXT_WEEK: Event[] = [
    on(MON, 'Lunch with the team', '12:00', '15:00'),
    on(TUE, 'Dentist', '09:00', '11:30'),
    on(TUE, 'Drawing', '15:00', '18:00'),
    on(WED, 'Workshop', '10:00', '16:00'),
    on(THU, 'Walk', '09:00', '11:00'),
    on(THU, 'Parents’ evening', '14:00', '15:00'),
    on(FRI, 'Cooking', '16:00', '19:00'),
  ],
  /** Nothing is free but one of the days. */
  ONLY_FRIDAY = [...NEXT_WEEK, whole('Conference', MON, FRI), whole('With Mum', '2027-01-09', '2027-01-11')],
  AWAY = [whole('In Abuja', MON, '2027-01-11')]
const question = (): Card =>
  card('', { to: [{ name: 'Maya Cole', address: ADDRESS, called: 'Maya' }], app: 'Gmail', logo: 'gmail' })
/** Words of theirs went onto a card for her. */
export const writes = ({ id }: Card): Step => ({
  id: 'writes-to',
  says: 'Write to Maya',
  stands: 'waits',
  app: 'Gmail',
  logo: 'gmail',
  at: GMAIL.id,
  card: id,
})
/** What she's asked stands on a card each time they pick something. */
export function finds(says: Says, more: Partial<Facts> = {}): Partial<Facts> {
  const [first, then] = [question(), question()]
  return days(says, {
    apps: [CALENDAR, GMAIL],
    things: [MAYA_IS()],
    cards: [first, then],
    does: { steps: [writes(first)] },
    thenDoes: { steps: [writes(then)] },
    ...more,
  })
}
