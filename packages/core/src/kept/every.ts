// Something that comes again and again: every morning at eight, every Monday, the first of every month.
// Kept as the hour on the clock where they set it, so eight stays eight when the clocks change.
import { z } from 'zod'
import { timeOf, whichDay } from '../when.ts'
import { momentThere, partsNow } from '../zones.ts'

export const Every = z.strictObject({
  at: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  /** Only on these, and Sunday is 0. Without it, and without `date`, it's every day. */
  days: z.array(z.int().min(0).max(6)).min(1).max(6).optional(),
  /** Once a month. The 31st is the last day of a shorter one. */
  date: z.int().min(1).max(31).optional(),
})
export type Every = z.infer<typeof Every>
/** It comes again, and this is what says when. */
export type Again = { at: string; zone: string; every?: Every | undefined }

const DAY_MS = 86_400_000,
  /** The 31st is never further away than this. */ FURTHEST_DAYS = 62

/** `day`: midnight there, counted as if it hung in Greenwich. */
function isOn({ days, date }: Every, day: number) {
  const its = new Date(day)
  if (date !== undefined) {
    const last = new Date(Date.UTC(its.getUTCFullYear(), its.getUTCMonth() + 1, 0)).getUTCDate()
    return its.getUTCDate() === Math.min(date, last)
  }
  return days ? days.includes(its.getUTCDay()) : true
}
/** Each day from today on, forwards or backwards, until one of them fits. */
function looks(every: Every, now: number, zone: string, way: 1 | -1, fits: (at: number) => boolean) {
  const wall = partsNow(new Date(now), zone),
    today = wall - (((wall % DAY_MS) + DAY_MS) % DAY_MS)
  for (let i = 0; i <= FURTHEST_DAYS; i++) {
    const day = today + way * i * DAY_MS
    if (!isOn(every, day)) continue
    const at = momentThere(`${new Date(day).toISOString().slice(0, 10)}T${every.at}`, zone)?.getTime()
    if (at !== undefined && fits(at)) return at
  }
  return undefined
}
/** The same days at another hour: where they are, that moment's. */
export const atHourOf = (every: Every, moment: Date, zone: string): Every => ({
  ...every,
  at: new Date(partsNow(moment, zone)).toISOString().slice(11, 16),
})
/** The next time it comes. */
export const nextAfter = (every: Every, now: number, zone: string) =>
  looks(every, now, zone, 1, (at) => at > now) ?? now + DAY_MS
/** The last time it came, if that's what they're looking at: an alarm of yesterday doesn't keep today's from ringing. */
export function cameLast({ at, zone, every }: Again, now: number) {
  const its = Date.parse(at)
  if (!every || its > now) return its
  return Math.max(its, looks(every, now, zone, -1, (one) => one <= now) ?? its)
}

const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  WEEKDAYS = '1,2,3,4,5',
  WEEKEND = '0,6'
export const partOf = (hour: number) =>
  hour < 4 ? 'night' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : hour < 22 ? 'evening' : 'night'
const nth = (n: number) =>
  `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

/** "Every morning", "Every weekday", "Every Monday and Thursday", "On the 1st of every month". */
export function whichDays({ at, days, date }: Every) {
  if (date !== undefined) return `On the ${nth(date)} of every month`
  if (!days) return `Every ${partOf(Number(at.slice(0, 2)))}`
  const all = days.toSorted((a, b) => a - b).join()
  if (all === WEEKDAYS) return 'Every weekday'
  if (all === WEEKEND) return 'Every weekend'
  // The week begins on Monday, and Sunday is its end.
  const names = days.toSorted((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((day) => NAMES[day]!)
  return `Every ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}`
}
/** "Every morning, 8:00" */
export function saysEvery(every: Every) {
  const [hour, minute] = every.at.split(':').map(Number)
  return `${whichDays(every)}, ${timeOf(new Date(2_000, 0, 1, hour, minute).toISOString())}`
}
/** "Next time: tomorrow". The hour stands above it. */
export const saysNext = (at: string, now = new Date()) => `Next time: ${whichDay(at, now)}`
