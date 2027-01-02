// What Kakite says about a day: "Yes, until six.", "No, you have Yoga then.", "Two people tomorrow". Every sentence of it is a rule, so it's there as soon as the calendar is.
import type { At } from '../deeds/deed.ts'
import { listed } from '../listed.ts'
import { capital } from '../memory/until.ts'
import { wordsFor } from '../number-words.ts'
import { saysDay } from '../sentence/when/says.ts'
import { momentThere, partsNow } from '../zones.ts'
import { spanOf, wholeDay, type Asked, type Span } from './asked.ts'
import type { Event } from './event.ts'
import { eventsIn, freeIn, freeUntil, isTheirsToDo, isWholeDay, spanIn, takenIn } from './free.ts'

const HOUR_MS = 3_600_000,
  /** A name longer than that is cut. */ MOST_LETTERS = 48,
  /** More than that, and nobody reads them in a sentence. */ MOST_NAMES = 2,
  EVENING = 17
const wallOf = (at: number, zone: string) => new Date(partsNow(new Date(at), zone))

/** "18:00", the way their device writes it. */
export const clockOf = (at: number, zone: string) =>
  new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: zone }).format(at)
/** "Half past noon" is nothing anybody says. */
const counted = (hour: number) => wordsFor(hour % 12 || 12),
  named = (hour: number) => (hour % 24 === 0 ? 'midnight' : hour === 12 ? 'noon' : counted(hour))
/** "six", "half past twelve", "a quarter to nine". What has no short word for it stays in digits. */
export function hourInWords(at: number, zone: string) {
  const wall = wallOf(at, zone),
    [hour, minute] = [wall.getUTCHours(), wall.getUTCMinutes()]
  if (minute === 0) return named(hour)
  if (minute === 15) return `a quarter past ${counted(hour)}`
  if (minute === 30) return `half past ${counted(hour)}`
  return minute === 45 ? `a quarter to ${counted(hour + 1)}` : clockOf(at, zone)
}

const noon = (day: string, zone: string) => momentThere(`${day}T12:00`, zone)!
/** "today", "tomorrow", "Friday", "15 January". */
const dayIn = (day: string, here: At) => saysDay(noon(day, here.zone), here) || 'today'
/** "Sunday", "Tomorrow", "15 January": as the beginning of a sentence. */
export const dayAs = (day: string, here: At) => capital(dayIn(day, here))
/** "Tomorrow at four", "Friday afternoon", "Tonight": what they asked about. */
export function askedSays(asked: Asked, here: At) {
  const { day, part, at, until, meal } = asked,
    its = dayIn(day, here),
    hour = (one: string) => hourInWords(Date.parse(one), here.zone)
  if (at && until) return capital(`${its} from ${hour(at)} to ${hour(until)}`)
  if (at) return capital(`${its} at ${hour(at)}`)
  if (meal) return capital(`${its}, for ${meal}`)
  if (!part) return capital(its)
  if (its === 'today') return part === 'evening' || part === 'night' ? 'Tonight' : `This ${part}`
  return capital(`${its} ${part}`)
}

/** "Tomorrow at four", in the middle of a sentence. */
export const inSentence = (says: string) =>
  /^(?:Today|Tomorrow|Tonight|This |Every )/.test(says) ? says.charAt(0).toLowerCase() + says.slice(1) : says

/** What it's called, short enough for a sentence. */
export function nameOf({ title }: Pick<Event, 'title'>) {
  const name = title?.trim().replace(/\s+/g, ' ') ?? ''
  return name.length > MOST_LETTERS ? `${name.slice(0, MOST_LETTERS).trimEnd()}…` : name
}
/** "you have Yoga", "you have Yoga and Lunch with Maya", "you have three things". */
function have(events: readonly Event[]) {
  const names = events.map(nameOf)
  if (names.length > MOST_NAMES) return `you have ${wordsFor(names.length)} things`
  // What others put in there can come without a name.
  return names.every(Boolean) ? `you have ${listed(names)}` : 'there’s something in your calendar'
}

/** "You have Yoga then", and it isn't asked whether that's all of the time. */
export function takenSays(by: readonly Event[]) {
  if (by.every(({ says }) => says === 'maybe')) return `You said maybe to ${nameOf(by[0]!)} then`
  return capital(by.some(isWholeDay) ? `${have(by.filter(isWholeDay))} all day` : `${have(by)} then`)
}

export type Free = {
  says: string
  is: 'free' | 'partly' | 'taken' | 'maybe'
  /** What the strip marks: the free time, or what's in the way. */ marks?: Span
  by: Event[]
}
/** Is that time free? `isSure`: every calendar answered. Without that nobody says yes. */
export function freeSays(
  asked: Asked,
  events: readonly Event[],
  { now, zone, isSure }: At & { isSure: boolean },
): Free {
  const day = wholeDay(asked.day, zone),
    whole = spanOf(asked, zone),
    isNow = now > whole.from && now < whole.until,
    span = { ...whole, from: isNow ? now : whole.from },
    by = takenIn(events, span, zone),
    isOnlyMaybe = by.length > 0 && by.every(({ says }) => says === 'maybe'),
    marks = by[0] && spanIn(by[0], zone),
    hour = (at: number) => hourInWords(at, zone),
    yes = (says: string, free: Span): Free => ({
      // Nobody is called free by a calendar that wasn’t read.
      says: isSure ? `Yes, ${says}.` : 'I see nothing then.',
      is: 'free',
      marks: free,
      by,
    })
  if (isOnlyMaybe) return { says: `Maybe. You said maybe to ${nameOf(by[0]!)} then.`, is: 'maybe', marks, by }
  if (by.some(isWholeDay))
    return { says: `No, ${have(by.filter(isWholeDay))} all day.`, is: 'taken', ...(marks && { marks }), by }

  if (asked.at && !asked.until) {
    if (by.length) return { says: `No, ${have(by)} then.`, is: 'taken', marks, by }
    const until = freeUntil(events, span.from, day.until, zone),
      isLate = wallOf(span.from, zone).getUTCHours() >= EVENING
    return yes(until < day.until ? `until ${hour(until)}` : isLate ? 'all evening' : 'the rest of the day', {
      from: span.from,
      until,
    })
  }

  const { part, meal } = asked
  if (!by.length)
    return yes(
      asked.at
        ? 'you’re free'
        : meal
          ? `you’re free for ${meal}`
          : isNow
            ? part
              ? `the rest of the ${part === 'night' ? 'evening' : part}`
              : 'the rest of the day'
            : `all ${part === 'night' ? 'evening' : (part ?? 'day')}`,
      span,
    )
  const free = freeIn(events, span, zone, Math.min(HOUR_MS, (span.until - span.from) / 2))
  if (!free.length || meal) return { says: `No, ${have(by)}${meal ? ' then' : ''}.`, is: 'taken', marks, by }
  const times = free.map(({ from, until }) =>
    from === span.from && !isNow && !asked.at
      ? `until ${hour(until)}`
      : until === span.until && !asked.at
        ? `after ${hour(from)}`
        : `from ${hour(from)} to ${hour(until)}`,
  )
  const [longest] = free.toSorted((a, b) => b.until - b.from - (a.until - a.from))
  return { says: `You’re free ${listed(times)}.`, is: 'partly', marks: longest!, by }
}

/** With more people than that in one thing, it's a thing and not a talk with people. */
const A_FEW = 3
/** "Two people tomorrow", "Three things on Friday", "Nothing tomorrow". What's over isn't counted any more. */
export function thingsSay(asked: Asked, events: readonly Event[], here: At) {
  const all = thingsIn(asked, events, here.zone),
    left = all.filter((event) => spanIn(event, here.zone).until > here.now),
    isRest = left.length < all.length && here.now > wholeDay(asked.day, here.zone).from,
    name = askedSays(asked, here),
    small = inSentence(name),
    when = small === name ? `on ${name}` : small,
    withPeople = left.filter(({ who }) => who?.length),
    people = new Set(withPeople.flatMap(({ who = [] }) => who.map(({ name: its, address }) => address ?? its))),
    isPeople = people.size > 0 && withPeople.every(({ who = [] }) => who.length <= A_FEW),
    count = isPeople ? people.size : left.length,
    kind = isPeople ? (count === 1 ? 'person' : 'people') : count === 1 ? 'thing' : 'things'
  if (!count) return `Nothing ${isRest ? 'more ' : ''}${when}`
  return `${capital(wordsFor(count))} ${isRest ? 'more ' : ''}${kind} ${when}`
}
/** Everything they have in that time. Of a day it's all of it, also what begins before eight. */
export function thingsIn(asked: Asked, events: readonly Event[], zone: string) {
  const isDay = !asked.at && !asked.part && !asked.meal
  return eventsIn(events.filter(isTheirsToDo), isDay ? wholeDay(asked.day, zone) : spanOf(asked, zone), zone)
}
