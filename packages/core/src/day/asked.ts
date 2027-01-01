// "Tomorrow at four", "on Friday", "tonight", "Saturday between two and four", "tomorrow for lunch": which time somebody asks about.
import { z } from 'zod'
import type { At } from '../deeds/deed.ts'
import { when, type Could } from '../sentence/when/read.ts'
import { DAY_MS, isoOf, midnightOf, type Part } from '../sentence/when/words.ts'
import { dayThere, momentThere, partsNow } from '../zones.ts'

const PARTS = ['morning', 'afternoon', 'evening', 'night'] as const satisfies Part[]
export const Asked = z.strictObject({
  day: z.iso.date(),
  part: z.enum(PARTS).optional(),
  /** From then on. */ at: z.iso.datetime().optional(),
  until: z.iso.datetime().optional(),
  /** What they want that time for. */ meal: z.enum(['breakfast', 'lunch', 'dinner']).optional(),
})
export type Asked = z.infer<typeof Asked>
export type Span = { from: number; until: number }

/** The hours people are awake, and mean by it. */
const DAY: [number, number] = [8, 23],
  HOURS: Record<Part, [number, number]> = { morning: [8, 12], afternoon: [12, 18], evening: [18, 23], night: [18, 23] },
  MEALS = { breakfast: [8, 10], lunch: [12, 14], dinner: [18, 21] } as const
const hourOf = (day: string, hour: number, zone: string) => {
  const on = hour < 24 ? day : isoOf(Date.parse(`${day}T00:00Z`) + DAY_MS)
  return momentThere(`${on}T${String(hour % 24).padStart(2, '0')}:00`, zone)!.getTime()
}
/** From midnight to midnight, where they are. */
export const wholeDay = (day: string, zone: string): Span => ({
  from: hourOf(day, 0, zone),
  until: hourOf(day, 24, zone),
})
/** The time that's asked about. With only an hour it's the moment itself. */
export function spanOf({ day, part, at, until, meal }: Asked, zone: string): Span {
  if (at) return { from: Date.parse(at), until: Date.parse(until ?? at) }
  const [from, to] = meal ? MEALS[meal] : part ? HOURS[part] : DAY
  return { from: hourOf(day, from, zone), until: hourOf(day, to, zone) }
}

/** Before that nobody asks whether they're free. */
const NIGHT_ENDS = 6
const FOR_A_MEAL = / (?:for|to have) (?:a )?(breakfast|lunch|dinner)$/,
  BETWEEN =
    /^(?:(?<before>.+?) )?(?:between|from) (?<from>.+?) (?:and|to|till|until) (?<until>.+?)(?: (?<after>(?:on|this|next|today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday).*))?$/
const SAYS_WHICH_HALF = /\d ?[ap]m\b|\b[ap]m\b|\bin the (?:morning|afternoon|evening)\b/
const asAsked = (at: Date, zone: string): Asked => ({ day: dayThere(at, zone), at: at.toISOString() })
/** Everything it could mean: one is certain, several are a question, none is for somebody who thinks. */
export function askedIn(said: string, { now, zone }: At): Asked[] {
  if (said === 'now') return [asAsked(new Date(now), zone)]
  const meal = FOR_A_MEAL.exec(said)?.[1] as Asked['meal'],
    words = said.replace(FOR_A_MEAL, ''),
    read = (one: string) => when(one, { for: 'calendar', now: new Date(now), zone }),
    span = BETWEEN.exec(words)?.groups
  if (span) {
    const day = [span.before, span.after].filter(Boolean).join(' '),
      // "From two to four in the afternoon": what's said at the end is about both.
      part = /\b(?:in the (?:morning|afternoon|evening)|[ap]m)$/.exec(span.until ?? '')?.[0] ?? '',
      [from, until] = [`${span.from} ${part}`, span.until!].map((one) => read(`${day} at ${one.replace(/^at /, '')}`))
    const starts = momentsOf(from!),
      // "From six to ten" in the evening: ten alone would be in the morning.
      ends = momentsOf(until!).flatMap((at) => (SAYS_WHICH_HALF.test(words) ? [at] : [at, new Date(+at + DAY_MS / 2)]))
    return starts.flatMap((at) => {
      const to = ends.toSorted((a, b) => +a - +b).find((one) => +one > +at && +one - +at <= DAY_MS / 2)
      return to ? [{ ...asAsked(at, zone), until: to.toISOString() }] : []
    })
  }
  const its = read(words)
  if (its.is === 'day')
    return [{ day: its.day, ...(its.part && { part: its.part }), ...(meal && !its.part && { meal }) }]
  // "Am I free for lunch?" is about the next one there is.
  if (its.is === 'none' && meal && !words.trim()) {
    const today = midnightOf(partsNow(new Date(now), zone)),
      [, ends] = MEALS[meal]
    return [{ day: isoOf(hourOf(isoOf(today), ends, zone) > now ? today : today + DAY_MS), meal }]
  }
  const all = momentsOf(its),
    // "At four" is never four in the night, unless they say so.
    awake = all.filter((at) => new Date(partsNow(at, zone)).getUTCHours() >= NIGHT_ENDS)
  return (awake.length ? awake : all).map((at) => asAsked(at, zone))
}
const THEN = /^(?:and |so )?(?:what about |how about |and )(.+)$/,
  ONLY_AN_HOUR = /^(?:at|from|between|in the) /
/** "And on Friday?": what's asked anew, without the words before it. */
export const afterAnd = (said: string) =>
  THEN.exec(
    said
      .toLowerCase()
      .replace(/[?.!,]+/g, '')
      .trim(),
  )?.[1]?.replace(/ then$/, '')
/** "And on Friday?", "What about at five?": the same again, for another time. Only an hour is about the day they're looking at. */
export function thenAsked(said: string, before: Asked | undefined, here: At): Asked | undefined {
  const its = afterAnd(said)
  if (!its) return undefined
  const day =
      before &&
      new Date(`${before.day}T00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long' }),
    [one, ...more] = askedIn(day && ONLY_AN_HOUR.test(its) ? `on ${day} ${its}` : its, here)
  return more.length ? undefined : one
}
function momentsOf(its: ReturnType<typeof when>): Date[] {
  if (its.is === 'at') return [its.at]
  // "In an hour": then it's that moment.
  if (its.is === 'long') return [its.at]
  if (its.is !== 'unsure' || its.why !== 'which-time') return []
  return its.could.flatMap((one: Could) => ('at' in one ? [one.at] : []))
}
