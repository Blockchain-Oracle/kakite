// Exactly what goes into their calendar. They saw it and pressed it, so nobody has to read it out of a sentence again.
import { z } from 'zod'
import type { Asked } from '../day/asked.ts'
import { usuallyMs } from '../day/how-long.ts'
import { dayAndTime, momentOf } from '../when.ts'

const MOST_TITLE = 200,
  title = z.string().trim().min(1).max(MOST_TITLE)
export const Puts = z.union([
  z.strictObject({ title, start: z.iso.datetime(), end: z.iso.datetime() }),
  /** Nobody has said an hour yet, so it stands over that whole day. */
  z.strictObject({ title, day: z.iso.date(), part: z.enum(['morning', 'afternoon', 'evening', 'night']).optional() }),
])
export type Puts = z.infer<typeof Puts>

export function putsOf(its: string, { day, at, until, part }: Asked): Puts {
  const name = its.slice(0, MOST_TITLE)
  return at
    ? { title: name, start: at, end: until ?? new Date(Date.parse(at) + usuallyMs(name)).toISOString() }
    : { title: name, day, ...(part && { part }) }
}
/** What they ask for with it, as it stands in the list of what Kakite did. */
export function asksToPut(puts: Puts) {
  const on = 'day' in puts ? puts.day : puts.start,
    day = momentOf(on).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  return `Put “${puts.title}” in my calendar, on ${day}.`
}
/** "Sunday evening. No time yet" */
export function noTimeYet({ day, part }: Extract<Puts, { day: string }>, now = new Date()) {
  const name = dayAndTime(day, now)
  if (!part) return `${name}. No time yet`
  if (name === 'Today') return `${part === 'night' ? 'Tonight' : `This ${part}`}. No time yet`
  return `${name.includes(' ') ? `${name}, ${part === 'night' ? 'at night' : `in the ${part}`}` : `${name} ${part}`}. No time yet`
}
