// "Every morning at eight", "at seven every weekday", "Mondays and Thursdays". Which days, and the clock goes through the one reader of times.
// What a clock can't say exactly isn't taken: every other week, twice a day, every ten minutes.
import { atHourOf, type Every } from '../../kept/every.ts'
import { PART_AT, type For } from './likely.ts'
import { A_TIME } from './only.ts'
import { when } from './read.ts'
import type { Part } from './words.ts'

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
  DAY = `(?:${DAYS.join('|')})`,
  EACH = '(?:every|each)(?: single)?',
  PART = '(?:morning|afternoon|evening|night)',
  AND = '(?:,? and |, | )',
  A_DATE = String.raw`(?:\d{1,2}(?:st|nd|rd|th)|first|second|third|fourth|fifth|tenth|fifteenth|twentieth|last day)`
/** Which days. Written for words in small letters, without the ’ in them. */
const WHICH = [
  `${EACH} ${DAY}(?:${AND}(?:${EACH} )?${DAY})*(?: ${PART})?`,
  `${EACH} (?:day|${PART}|weekday|weekend)(?: ${PART})?`,
  `(?:on )?${DAY}s(?:${AND}(?:on )?${DAY}s)*`,
  '(?:on )?(?:weekdays|weekends)',
  'daily',
  `(?:on )?the ${A_DATE} (?:day )?of ${EACH} month`,
  `${EACH} month on the ${A_DATE}`,
].join('|')
/** What it looks like inside a sentence, so a hole for it takes nothing else. */
export const AGAIN_AND_AGAIN = `(?:(?:${A_TIME}) )?(?:${WHICH})(?: (?:${A_TIME}))?(?![\\p{L}\\p{N}])`
const ALL = new RegExp(`^(?:(.+?) )??(${WHICH})(?: (.+))?$`, 'u'),
  AT_FIRST = new RegExp(`^(${AGAIN_AND_AGAIN}), `, 'u')
/** "Every morning at eight, show me": the comma only says that somebody took a breath. */
export const withoutBreath = (said: string) => said.replace(AT_FIRST, (_, its: string) => `${its.replaceAll(',', '')} `)

const NTHS = ['first', 'second', 'third', 'fourth', 'fifth'],
  MORE_NTHS: Record<string, number> = { tenth: 10, fifteenth: 15, twentieth: 20, 'last day': 31 }
function daysIn(which: string): Pick<Every, 'days' | 'date'> {
  const date = new RegExp(`the (${A_DATE})`).exec(which)?.[1]
  if (date && which.includes('month'))
    return { date: Number.parseInt(date) || MORE_NTHS[date] || NTHS.indexOf(date) + 1 }
  if (/weekday/.test(which)) return { days: [1, 2, 3, 4, 5] }
  if (/weekend/.test(which)) return { days: [0, 6] }
  const days = DAYS.flatMap((day, i) => (which.includes(day) ? [i] : []))
  return days.length && days.length < DAYS.length ? { days } : {}
}
/** Nobody gets up at an hour we made up. So these stand there to press. */
const WAKES_AT = ['06:00', '07:00', '08:00']

/** More than one: it's every day at seven, and nobody said which seven. Nothing: it's no time that comes again. */
export function everyIn(said: string, { for: kind, now, zone }: { for: For; now: Date; zone: string }): Every[] {
  const [, before = '', which, after = ''] = ALL.exec(said) ?? []
  if (!which || (before && after)) return []
  const part = new RegExp(PART).exec(which)?.[0] as Part | undefined,
    // "Seven every day": a number alone is only read as a time after "at".
    clock = (before || after).replace(
      /^(?=\d|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b)/,
      'at ',
    ),
    days = daysIn(which)
  if (!clock) {
    if (kind === 'alarm' && (!part || part === 'morning')) return WAKES_AT.map((at) => ({ at, ...days }))
    return [{ at: `${String(PART_AT[part ?? 'morning']).padStart(2, '0')}:00`, ...days }]
  }
  // Every day has the same clock, so tomorrow's says it.
  const its = when(`${clock} tomorrow${part ? ` ${part}` : ''}`, { for: kind, now, zone }),
    all =
      its.is === 'at' ? [its.at] : its.is === 'unsure' ? its.could.flatMap((one) => ('at' in one ? [one.at] : [])) : []
  return [...new Set(all.map((moment) => atHourOf({ at: '', ...days }, moment, zone).at))].map((at) => ({
    at,
    ...days,
  }))
}
