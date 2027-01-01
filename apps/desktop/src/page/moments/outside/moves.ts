// Something in their calendar that gets another time: done at once when it's only theirs, and on a card when somebody else is in it.
import type { Moved } from '@kakite/core/day/moved'
import type { Card } from '@kakite/core/cards/card'
import type { Step } from '@kakite/core/kept/job'
import { CALENDAR, days, WEEK } from './days.ts'
import { card, type Facts } from './facts.ts'

const at = (day: string, from: string, until: string) => ({
    at: new Date(`${day}T${from}`).toISOString(),
    until: new Date(`${day}T${until}`).toISOString(),
  }),
  THU = '2026-12-31',
  FRI = '2027-01-01',
  IN_CALENDAR = { app: 'Google Calendar', logo: 'googlecalendar', at: CALENDAR.id }
export const moved = (its: Moved, more: Partial<Step> = {}): Step => ({
    id: 'day-moves',
    says: its.name,
    stands: 'done',
    ...IN_CALENDAR,
    when: its.to.at,
    until: its.to.until!,
    moved: its,
    canUndo: true,
    link: 'https://calendar.google.com/event?eid=yoga',
    ...more,
  }),
  YOGA: Moved = { name: 'Yoga', from: at(THU, '18:00', '20:00'), to: at(THU, '19:00', '21:00') },
  YOGA_FRIDAY: Moved = { ...YOGA, to: at(FRI, '18:00', '20:00') },
  LUNCH: Moved = {
    name: 'Lunch with Maya',
    from: at(THU, '13:00', '14:30'),
    to: at(THU, '14:00', '15:30'),
    who: ['Maya Cole'],
  }
/** Their week, and the job that moved something in it. */
export const moves = (does: NonNullable<Facts['does']>, more: Partial<Facts> = {}) =>
  days(() => ({ events: WEEK }), { does, ...more })
/** Whoever is in it only hears of it after a yes. */
export function asksFirst(its: Moved, words: string, more: Partial<Card> = {}): Partial<Facts> {
  const waits = card(words, {
    to: its.who!.map((name) => ({ name, address: `${name.split(' ')[0]!.toLowerCase()}@example.com` })),
    app: 'Google Calendar',
    logo: 'googlecalendar',
    fixed: true,
    moved: its,
    ...more,
  })
  return moves({ steps: [moved(its, { stands: 'waits', card: waits.id, canUndo: false })] }, { cards: [waits] })
}
