// "Next week", "this weekend", "in the next two weeks", "on Friday", or nothing at all: which days may be looked through to find a time.
import { z } from 'zod'
import type { At } from '../deeds/deed.ts'
import { NUMBERS } from '../number-words.ts'
import { A_TIME } from '../sentence/when/only.ts'
import { DAY_MS, isoOf, midnightOf, weekdayOf } from '../sentence/when/words.ts'
import { partsNow } from '../zones.ts'
import { afterAnd, Asked, askedIn } from './asked.ts'

export const Range = z.strictObject({
  from: z.iso.date(),
  /** The last day, and that one counts too. */ to: z.iso.date(),
  /** "next week", in the middle of a sentence. Nothing when they didn't say, or named one day. */
  says: z.string().min(1).max(40).optional(),
  part: Asked.shape.part,
})
export type Range = z.infer<typeof Range>

/** Said without a word for it. */
export const SOON = 'soon'
/** What such a time looks like inside a sentence. */
export const A_RANGE = String.raw`(?:${SOON}|(?:(?:in|at|on|over|during|within) )?(?:this|next|the(?: next| coming)?)(?: (?:few|couple of|\d|${NUMBERS.slice(1, 4).join('|')}))? (?:days|weeks?|weekend|month)|the week after next|${A_TIME})`

const A_WEEK = 7,
  /** "The next few days" */ A_FEW = 5,
  /** A calendar is read for a month at the most. */ MOST_DAYS = 31,
  COUNTED = new RegExp(String.raw`^(?:the )?(?:next|coming) (few|couple of|\d|${NUMBERS.join('|')}) (days|weeks)$`)
const countOf = (word: string) =>
  word === 'couple of' ? 2 : NUMBERS.includes(word) ? NUMBERS.indexOf(word) + 1 : Number(word)

/** Nothing, when it isn't certain which days those are. */
export function rangeIn(said: string, here: At): Range | undefined {
  const today = midnightOf(partsNow(new Date(here.now), here.zone)),
    /** Monday is 0. */ weekday = (weekdayOf(today) + 6) % A_WEEK,
    days = (from: number, to: number, says?: string): Range => ({
      from: isoOf(today + from * DAY_MS),
      to: isoOf(today + to * DAY_MS),
      ...(says && { says }),
    }),
    its = said.replace(/^(?:in|at|on|over|during|within) /, ''),
    sunday = A_WEEK - 1 - weekday
  if (its === SOON) return days(1, A_WEEK)
  if (its === 'this week') return days(0, sunday, its)
  if (its === 'next week' || its === 'the next week' || its === 'the coming week')
    return days(sunday + 1, sunday + A_WEEK, 'next week')
  if (its === 'the week after next') return days(sunday + 1 + A_WEEK, sunday + 2 * A_WEEK, its)
  if (/^(?:this|the)(?: coming)? weekend$/.test(its)) return days(Math.max(0, sunday - 1), sunday, 'this weekend')
  if (its === 'this month' || its === 'next month') {
    const at = new Date(today),
      [year, month] = [at.getUTCFullYear(), at.getUTCMonth() + (its === 'next month' ? 1 : 0)],
      first = Math.max(today, Date.UTC(year, month, 1))
    return { from: isoOf(first), to: isoOf(Date.UTC(year, month + 1, 0)), says: its }
  }
  const [, count, unit] = COUNTED.exec(its) ?? []
  if (count && unit) {
    const many = count === 'few' ? (unit === 'days' ? A_FEW : 0) : countOf(count) * (unit === 'days' ? 1 : A_WEEK)
    return many > 0 && many <= MOST_DAYS
      ? days(1, many, `in the next ${count === 'few' ? 'few' : count} ${unit}`)
      : undefined
  }
  // One day, or a part of one. With an hour they've found the time themselves.
  const [one, ...more] = askedIn(said, here)
  return one && !more.length && !one.at && !one.meal
    ? { from: one.day, to: one.day, ...(one.part && { part: one.part }) }
    : undefined
}
/** "And the week after next?", while they look at the days of another week. */
export function thenRange(said: string, here: At): Range | undefined {
  const its = afterAnd(said)
  return its === undefined ? undefined : rangeIn(its === 'the week after' ? 'the week after next' : its, here)
}
export const isOneDay = ({ from, to }: Range) => from === to
