// Until when a sentence is true: "until Friday", "for two weeks".
import { type Body } from '../kept/thing.ts'
import { dayThere, momentThere } from '../zones.ts'

/* ---------- until when ---------- */

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]
const COUNTS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  couple: 2,
}
export const A_DAY_MS = 86_400_000,
  IN_A_WEEK = 7
const NTH = String.raw`(\d{1,2})(?:st|nd|rd|th)?`,
  ITS_MONTH = `(${MONTHS.map((month) => `${month}|${month.slice(0, 3)}`).join('|')})`
const UNTIL = String.raw`(?:up )?(?:until|till|’til|'til|through)`
const LASTS = new RegExp(
  String.raw`,?\s*\b(?:${UNTIL} (?:the )?(?:${NTH}(?: of)? ${ITS_MONTH}|${ITS_MONTH}\.? ${NTH}|${NTH}|(tomorrow|today|tonight|${WEEKDAYS.join('|')})|end of (?:the |this )?(week|month|year))|(?:for (?:the next |another )?(\d{1,2}|${Object.keys(COUNTS).join('|')})(?: of)? (day|week|month)s?)|(today|tonight|this (?:week|month|year)))\b(?:,? (\d{4})\b)?(?: (?:morning|afternoon|evening|night))?`,
  'i',
)
/** It says that it ends, and nobody here can say when. */
const ENDS_SOMEHOW = new RegExp(
  String.raw`\b(?:${UNTIL}|as long as|for now|at the moment|tomorrow|next (?:week|month|year)|this (?:weekend|summer|winter|spring|autumn|fall))\b`,
  'i',
)
type Day = { y: number; m: number; d: number }
const dayOf = (at: Date, zone: string): Day => {
  const [y, m, d] = dayThere(at, zone).split('-').map(Number) as [number, number, number]
  return { y, m, d }
}
const later = ({ y, m, d }: Day, days: number): Day => {
  const to = new Date(Date.UTC(y, m - 1, d) + days * A_DAY_MS)
  return { y: to.getUTCFullYear(), m: to.getUTCMonth() + 1, d: to.getUTCDate() }
}
const lastOf = (y: number, m: number): Day => {
  const to = new Date(Date.UTC(y, m, 0))
  return { y: to.getUTCFullYear(), m: to.getUTCMonth() + 1, d: to.getUTCDate() }
}
const isReal = ({ y, m, d }: Day) => {
  const is = new Date(Date.UTC(y, m - 1, d))
  return is.getUTCMonth() === m - 1 && is.getUTCDate() === d
}
const isBefore = (a: Day, b: Day) => a.y * 10_000 + a.m * 100 + a.d < b.y * 10_000 + b.m * 100 + b.d
const two = (one: number) => String(one).padStart(2, '0')
export const capital = (words: string) => words.charAt(0).toLocaleUpperCase() + words.slice(1)

/** "Until the 3rd" is until the end of that day, where they are. The words get the real day, because "until Friday" says nothing next week. */
export function untilIn(
  words: string,
  now: Date,
  zone: string,
): { until: string; words: string } | 'no idea' | undefined {
  const found = LASTS.exec(words)
  if (!found) return ENDS_SOMEHOW.test(words) ? 'no idea' : undefined
  const [all, d1, m1, m2, d2, d3, near, endOf, count, unit, during, year] = found,
    today = dayOf(now, zone)
  const monthOf = (name: string) => MONTHS.findIndex((month) => month.startsWith(name.toLowerCase())) + 1
  const day = ((): Day | undefined => {
    const its = d1 ?? d2,
      month = m1 ?? m2
    if (year) return its && month ? { y: Number(year), m: monthOf(month), d: Number(its) } : undefined
    if (its && month) {
      const same = { y: today.y, m: monthOf(month), d: Number(its) }
      return isBefore(same, today) ? { ...same, y: same.y + 1 } : same
    }
    if (d3) {
      const same = { ...today, d: Number(d3) }
      return isBefore(same, today)
        ? { y: today.m === 12 ? today.y + 1 : today.y, m: (today.m % 12) + 1, d: Number(d3) }
        : same
    }
    const end = endOf ?? during?.replace(/^this /i, ''),
      weekday = new Date(Date.UTC(today.y, today.m - 1, today.d)).getUTCDay()
    if (near) {
      const is = near.toLowerCase(),
        at = WEEKDAYS.indexOf(is)
      return is === 'tomorrow'
        ? later(today, 1)
        : at < 0
          ? today
          : later(today, (at - weekday + IN_A_WEEK) % IN_A_WEEK || IN_A_WEEK)
    }
    if (end) {
      const is = end.toLowerCase()
      return is === 'week'
        ? later(today, (IN_A_WEEK - weekday) % IN_A_WEEK)
        : is === 'month'
          ? lastOf(today.y, today.m)
          : is === 'year'
            ? { y: today.y, m: 12, d: 31 }
            : today
    }
    const many = COUNTS[count!.toLowerCase()] ?? Number(count)
    if (unit!.toLowerCase() !== 'month') return later(today, many * (unit!.toLowerCase() === 'week' ? IN_A_WEEK : 1))
    const to = lastOf(today.y, today.m + many)
    return { ...to, d: Math.min(to.d, today.d) }
  })()
  const until = day && isReal(day) ? momentThere(`${day.y}-${two(day.m)}-${two(day.d)}T23:59`, zone) : undefined
  if (!until || !day) return 'no idea'
  const says = `until ${day.d} ${capital(MONTHS[day.m - 1]!)}${!year && (day.y === today.y || (day.y === today.y + 1 && day.m < today.m)) ? '' : ` ${day.y}`}`
  return {
    until: until.toISOString(),
    words: `${words.slice(0, found.index)} ${says}${words.slice(found.index + all.length)}`
      .replaceAll(/\s+/g, ' ')
      .trim(),
  }
}
export const isOver = ({ until }: Pick<Body<'fact'>, 'until'>, now = Date.now()) =>
  until !== undefined && Date.parse(until) < now
