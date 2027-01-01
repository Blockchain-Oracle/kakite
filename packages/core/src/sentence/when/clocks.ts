// What's left to read once words.ts is through: a day and a clock time, each written one of a few ways.
import { DAY_MS, midnightOf } from './words.ts'

export type Clock = { hour: number; minute: number; isSure: boolean }
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'],
  MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(?:uary|ruary|ch|il|e|y|ust|t|tember|ober|ember)?\\b',
  /** A date that was over less than this ago isn't next year's. */
  JUST_OVER_MS = 60 * DAY_MS
const DATE = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g,
  DAY_FIRST = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${MONTH}(?:,? (\\d{4}))?`, 'g'),
  MONTH_FIRST = new RegExp(`\\b${MONTH} (\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)(?:,? (\\d{4}))?`, 'g'),
  NAMED = /\b(?:the )?(day after tomorrow|today|tomorrow)\b/g,
  AWAY =
    /\b(?:in|within|after) (\d+) (day|week|month|year)s?\b|\b(\d+) (day|week|month|year)s? (?:from (?:now|today)|later)\b/g,
  CLOCK = /\b(?:at )?(\d{1,2}):(\d\d) ?(am|pm)?\b|\b(?:at )?(\d{1,2}) ?(am|pm)\b|\bat (\d{1,2})\b(?![:\d%])/g

/** `left` is what none of it could read. */
export function daysAndClocks(text: string, now: number): { days: Set<number>; clocks: Clock[]; left: string } {
  const days = new Set<number>(),
    clocks: Clock[] = [],
    today = midnightOf(now),
    [year, month] = [new Date(now).getUTCFullYear(), new Date(now).getUTCMonth()]
  // "From 2 to 4" begins at 2.
  let left = text.replace(
    /(\bat \d{1,2}(?::\d\d)?(?: ?[ap]m)?) ?(?:to|until|till|-) ?\d{1,2}(?::\d\d)?(?: ?[ap]m)?\b/g,
    '$1',
  )
  const take = (what: RegExp, by: (...found: string[]) => boolean) => {
    left = left.replace(what, (all, ...found) => (by(...found) ? ' ' : all))
  }
  const date = (y: number, m: number, d: number) => {
    const its = Date.UTC(y, m, d)
    if (new Date(its).getUTCDate() === d) days.add(its)
    return new Date(its).getUTCDate() === d
  }
  /** No year said: this one, or the next when it's long over. */
  const inYear = (m: string, d: string, said?: string) => {
    const at = MONTHS.indexOf(m)
    return date(
      said ? Number(said) : Date.UTC(year, at, Number(d)) < today - JUST_OVER_MS ? year + 1 : year,
      at,
      Number(d),
    )
  }
  take(DATE, (y, m, d) => date(Number(y), Number(m) - 1, Number(d)))
  take(DAY_FIRST, (d, m, y) => inYear(m!, d!, y))
  take(MONTH_FIRST, (m, d, y) => inYear(m!, d!, y))
  take(AWAY, (one, unit, two, other) => {
    const [count, its] = [Number(one ?? two), unit ?? other]
    if (its === 'day' || its === 'week') days.add(today + count * (its === 'week' ? 7 : 1) * DAY_MS)
    else {
      const months = month + count * (its === 'year' ? 12 : 1),
        last = new Date(Date.UTC(year, months + 1, 0)).getUTCDate()
      days.add(Date.UTC(year, months, Math.min(new Date(now).getUTCDate(), last)))
    }
    return true
  })
  take(NAMED, (name) => !!days.add(today + (name === 'today' ? 0 : name === 'tomorrow' ? 1 : 2) * DAY_MS))
  take(CLOCK, (hour, minutes, half, whole, itsHalf, alone) => {
    const said = Number(hour ?? whole ?? alone),
      pm = half ?? itsHalf
    if (said > 24 || Number(minutes ?? 0) > 59 || (pm && (said > 12 || said === 0))) return false
    clocks.push({
      hour: pm ? (said % 12) + (pm === 'pm' ? 12 : 0) : said,
      minute: Number(minutes ?? 0),
      isSure: !!pm || said > 12 || said === 0,
    })
    return true
  })
  return { days, clocks, left }
}
