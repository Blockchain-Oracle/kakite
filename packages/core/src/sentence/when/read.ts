// When does somebody mean? "Half past six tomorrow", "in ten", "Friday next week". No model, no server: words.ts writes it in digits, clocks.ts reads those, likely.ts knows which seven o'clock, and here it's decided what it means.
// A wrong alarm is worse than a question. So where two readings are possible it says so, and gives both.
import { momentThere, partsNow } from '../../zones.ts'
import { daysAndClocks, type Clock } from './clocks.ts'
import { hoursOf, likelier, PART_HOURS, type For } from './likely.ts'
import {
  DAY_MS,
  inDigits,
  isoOf,
  midnightOf,
  NAMES_A_DATE,
  NAMES_A_MONTH,
  weekdayOf,
  type Part,
  type Why,
} from './words.ts'

export type Could = { at: Date } | { day: string; part?: Part }
export type When =
  /** A length from now. The clocks changing in between makes no difference to it. */
  | { is: 'long'; ms: number; at: Date }
  | { is: 'at'; at: Date }
  /** A day, perhaps with "in the morning", and no clock time. Whoever asked decides when on that day. */
  | { is: 'day'; day: string; part?: Part }
  | { is: 'unsure'; why: Why; could: Could[] }
  /** Every Monday: that's no moment. What comes again, `every.ts` reads. */
  | { is: 'again' }
  | { is: 'none' }

const HOUR_MS = 3_600_000,
  MINUTE_MS = 60_000,
  /** Before this hour "tomorrow" may still mean the day that has already begun. */
  DAY_BEGINS = 4
const OVER =
  /\b(?:yesterday|ago|last (?:night|week|month|year|time|sunday|monday|tuesday|wednesday|thursday|friday|saturday))\b/
const PIECE = /(\d+(?:\.\d+)?) ?(h|hrs?|hours?|m|mins?|minutes?|s|secs?|seconds?)\b/g,
  LENGTH = /(?:\d+(?:\.\d+)? ?(?:h|hrs?|hours?|m|mins?|minutes?|s|secs?|seconds?)\b(?:,? (?:and )?)?)+/g

/** A number, or "weeks", that's still there when everything has been read. */
const LEFT =
  /(?<![#\w-])(?:\d{1,2}(?::\d\d)?(?![\w%-])|(?!20[2-9]\d)[012]\d[0-5]\d\b|\d+[a-z]+)|\b(?:hours?|minutes?|seconds?|days|weeks?|months?|o'clock|past|noon|today|tomorrow|(?:day|night) (?:before|after))\b/

type Read = {
  isAgain?: true
  why?: Why
  days?: number[]
  ms?: number
  day?: number
  part?: Part
  clock?: Clock
  isMidnight?: true
}

/** "1 hour 5 minutes 30 seconds". Two lengths of the same kind are two lengths, not one long one. */
function msOf(said: string): number | undefined {
  let last = Infinity,
    sum = 0
  for (const [, count, unit] of said.matchAll(PIECE)) {
    const its = unit!.startsWith('h') ? HOUR_MS : unit!.startsWith('m') ? MINUTE_MS : 1_000
    if (its >= last) return undefined
    last = its
    sum += Number(count) * its
  }
  return sum
}

/** What stands there, and nothing guessed. `now` is the wall clock, counted as if it hung in Greenwich. */
function read(said: string, now: number, kind?: For): Read {
  // What's over says nothing about when: "Lunch on Thursday at 1? Did you see the game last night?"
  const written = inDigits(
    said
      .split(/(?<=[.!?])\s+(?=[A-Z])/)
      .filter((sentence) => !OVER.test(sentence.toLowerCase()))
      .join(' ')
      // "Call me now" has no time in it.
      .replace(/\b(?:just |right )?now\b(?<!from now)/gi, ' '),
    now,
  )
  let { text } = written
  if (written.isAgain) return { isAgain: true }
  const out: Read = { part: written.part, why: written.why, days: written.days }
  if (out.why) return out

  // A length: after "in", before "from now", and for a timer anywhere.
  const isLength = (at: number, all: string) =>
      kind === 'timer' ||
      /\b(?:in|after|within|another) $/.test(text.slice(0, at)) ||
      /^ ?(?:from now\b|later\b|,? (?:then|and) remind)/.test(text.slice(at + all.length)),
    found = [...text.matchAll(LENGTH)].filter((one) => isLength(one.index, one[0]))
  if (found.length > 1 && kind === 'timer') return { why: 'more-than-one' }
  if (found[0]) {
    const ms = msOf(found[0][0])
    return ms && !LEFT.test(text.replace(found[0][0], ' ')) ? { ms } : { why: 'more-than-one' }
  }
  text = text.replace(LENGTH, ' ')
  const bare = (
    kind === 'timer'
      ? /\b(?:in|for|timer|set)[,:]? (\d+(?:\.\d+)?)\b(?! ?[:\dap])/
      : /\bin (\d{1,2})\b(?= ?(?:$|[.,!?]|to\b|please\b))/
  ).exec(text)
  if (bare) return { ms: Number(bare[1]) * MINUTE_MS }

  if (/\bmidnight\b/.test(text)) out.isMidnight = true
  // A lonely number is only a time after "at".
  text = text
    .replace(/\bmidnight\b/g, ' ')
    // "Alarm six"
    .replace(kind === 'alarm' ? /\balarm[,:]? (?=\d{1,2}(?::\d\d)?\b)/ : /$^/, 'alarm at ')
    .replace(
      new RegExp(
        `\\b(?:${kind === 'alarm' ? 'for|' : ''}by|before|around|about|until|till|from) (?=\\d{1,2}(?::\\d\\d)?\\b(?!-|:\\d\\d:| ?\\w+ (?:of|\\d{4})))`,
        'g',
      ),
      'at ',
    )
  const { days: allDays, clocks, left } = daysAndClocks(text, now)
  // "30 February", and "in November".
  if (!allDays.size && NAMES_A_DATE.test(text)) return { why: 'no-such-time' }
  if (!allDays.size && NAMES_A_MONTH.test(text)) return { why: 'which-day' }
  if (allDays.size > 1) return { why: 'more-than-one', days: [...allDays] }
  if (new Set(clocks.map(({ hour, minute }) => hour * 60 + minute)).size > 1) return { why: 'more-than-one' }
  // Something about time that nobody read: then we haven't understood it, however sure the rest looks.
  if ((allDays.size || clocks.length || out.part || out.isMidnight) && LEFT.test(left)) return { why: 'more-than-one' }
  ;[out.day] = allDays
  ;[out.clock] = clocks
  if (out.day !== undefined && written.weekday !== undefined && weekdayOf(out.day) !== written.weekday)
    return { why: 'no-such-time', days: [out.day] }
  // Three in the night, or three in the afternoon, and tomorrow has begun or not.
  if (/\btomorrow\b/.test(text) && new Date(now).getUTCHours() < DAY_BEGINS && out.day !== undefined)
    return { ...out, why: 'which-day', days: [out.day - DAY_MS, out.day] }
  return out
}

const hasAny = ({ ms, day, part, clock, isMidnight }: Read) => !!(ms || day || part || clock || isMidnight)

const unsure = (why: Why, could: Could[] = []): When => ({ is: 'unsure', why, could })

export function when(said: string, { for: kind, now, zone }: { for?: For; now: Date; zone: string }): When {
  const wall = partsNow(now, zone),
    today = midnightOf(wall)
  /** That time on the wall, as a moment. In spring one hour isn't there at all. */
  const moment = (its: number) => {
    const at = momentThere(new Date(its).toISOString(), zone)!
    return partsNow(at, zone) === its ? at : undefined
  }

  // "We meet Tuesday, no, Friday": the last word counts. "Remind me at 5 to call Maya at 6": the first, and the rest is what it's about.
  const last = said.split(/,? \b(?:no|sorry|i mean|actually|wait)\b,? /i).at(-1)!,
    kept = last !== said && hasAny(read(last, wall, kind)) ? last : said,
    cut =
      /^(.*?) (?:to|that) (?!(?:the |a )?(?:\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b)(.*)$/i.exec(
        kept,
      )
  let found = read(kept, wall, kind)
  if (cut && !found.isAgain) {
    const [head, rest] = [read(cut[1]!, wall, kind), read(cut[2]!, wall, kind)]
    const hasTime = ({ clock, isMidnight }: Read) => !!clock || !!isMidnight
    if (head.ms || head.why) found = head
    else if (hasTime(head)) found = rest.day !== undefined && head.day === undefined ? { why: 'which-day' } : head
    else if (head.day !== undefined || head.part)
      found = {
        ...head,
        clock: head.day === undefined || rest.day === undefined ? rest.clock : undefined,
        part: head.part ?? rest.part,
      }
  }

  // "Move my two o'clock to three" has two times in it, and which is which isn't ours to say.
  const moved = /\b(?:move|change|push|shift|switch|reschedule)\b(.*?)\bto\b(.*)$/i.exec(kept)?.slice(1)
  if (moved?.every((part) => hasAny(read(`at ${part.trim()}`, wall, kind)))) return unsure('more-than-one')

  if (found.isAgain) return { is: 'again' }
  if (found.ms) return { is: 'long', ms: found.ms, at: new Date(now.getTime() + found.ms) }
  if (found.why)
    return unsure(
      found.why,
      found.days?.map((day) => ({ day: isoOf(day), ...(found.part && { part: found.part }) })),
    )
  const { day, part, clock } = found,
    dayBase = day ?? today
  if (day !== undefined && day < today) return unsure('over')

  if (found.isMidnight) {
    const next = today + DAY_MS
    if (day === undefined || day === today) return { is: 'at', at: moment(next)! }
    return unsure(
      'which-day',
      [day, day + DAY_MS].map((one) => ({ at: moment(one)! })),
    )
  }
  if (!clock) {
    if (day === undefined && !part) return { is: 'none' }
    // "In the morning", said in the afternoon, is tomorrow's.
    const ends = part ? today + PART_HOURS[part][1] * HOUR_MS : Infinity,
      its = day ?? (wall < ends ? today : today + DAY_MS)
    if (day === today && wall >= ends) return unsure('over')
    if (kind === 'alarm' || kind === 'timer') return unsure('which-time')
    // Whose morning, when it's morning now?
    if (day === undefined && part === 'morning' && its === today && wall > today + PART_HOURS.morning[0] * HOUR_MS)
      return unsure(
        'which-day',
        [today, today + DAY_MS].map((one) => ({ day: isoOf(one), part })),
      )
    return { is: 'day', day: isoOf(its), ...(part && { part: part === 'night' && its === today ? 'evening' : part }) }
  }

  const hours = hoursOf(clock, part, kept.toLowerCase())
  if (!hours.length || clock.hour > 24 || clock.minute > 59) return unsure('no-such-time')
  let could = hours.map((hour) => dayBase + hour * HOUR_MS + clock.minute * MINUTE_MS)
  // No day said: the next one there is. A day said: it has to be still to come.
  could = day === undefined ? could.map((one) => (one > wall ? one : one + DAY_MS)) : could.filter((one) => one > wall)
  if (part === 'night' && day === today && could.length > 1) could = [Math.min(...could)]
  if (!could.length) return unsure('over')
  if (could.length > 1 && !part)
    could = likelier(could[0]!, could[1]!, kind, kept.toLowerCase(), wall, day !== undefined)
  const moments = could.map(moment)
  if (moments.includes(undefined)) return unsure('no-such-time')
  if (moments.length > 1)
    return unsure(
      'which-time',
      moments.toSorted((a, b) => +a! - +b!).map((at) => ({ at: at! })),
    )
  return { is: 'at', at: moments[0]! }
}
