// "Move lunch to two.", "Push yoga back an hour.", "Move tomorrow's meeting with Priya to Friday.": which thing in their calendar that is, and where it goes.
// The sentence is read first, and nobody looks into a calendar for one that isn't about it. Which two o'clock it is only the thing itself knows: lunch at one goes to two in the afternoon. Whatever isn't certain is for somebody who thinks.
import type { At } from '../deeds/deed.ts'
import { A_TIME, A_TIME_BETWEEN } from '../sentence/when/only.ts'
import { AGAIN_AND_AGAIN } from '../sentence/when/every.ts'
import { dayThere, momentThere, partsNow } from '../zones.ts'
import { askedIn, wholeDay, type Asked, type Span } from './asked.ts'
import type { Event } from './event.ts'
import { isTheirsToDo, isWholeDay, spanIn } from './free.ts'
import { HAS_A_DAY } from './in-letter.ts'

export type Move = {
  /** The words it's called by. */ called: string[]
  /** "My meeting": any of them, so a day or an hour has to say which. */ isAny: boolean
  /** "My next meeting" */ isNext: boolean
  /** When it is now, when they say so. */ on?: string
  to: { at: string } | { in: string; isBack: boolean }
}

const BEFORE = String.raw`^(?:please |can you |could you |can we |could we |lets )*`,
  VERB = '(?:move|shift|push|bring|put|change|reschedule|switch|postpone|delay|make)',
  LONG = String.raw`(?:an?|half an|one|two|three|four|five|six|ten|fifteen|twenty|thirty|forty five|ninety|\d{1,3}) (?:hours?|minutes?|mins?|days?|weeks?)(?: and a half)?`,
  ENDS = '(?: please| instead)*$',
  TO = new RegExp(
    String.raw`${BEFORE}${VERB} (?<what>.+?)(?: from (?<from>${A_TIME}))?(?: (?:back|forward|up|over))? (?:to|till|until|for) (?<to>(?:at |on )?${A_TIME})${ENDS}`,
    'u',
  ),
  BY = new RegExp(
    String.raw`${BEFORE}(?<verb>${VERB}) (?<what>.+?)(?: (?<way>back|forward|up|later|earlier))?(?: by)? (?<long>${LONG})(?: (?<end>later|earlier|back|forward))?${ENDS}`,
    'u',
  )
/** Everybody pushes back what comes later, and brings forward what comes sooner. A thing that's "moved back" goes either way. */
const LATER = /^(?:push|postpone|delay) (?:back|)$|^\S+ later$/,
  EARLIER = /^(?:bring) (?:forward|up)$|^\S+ earlier$/

const WEEKDAY = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday',
  /** "Tomorrows lunch", "this evenings yoga", "fridays meeting" */
  DAY_FIRST = new RegExp(
    `^(?<on>today|tomorrow|tonight|(?:this |tomorrow )(?:morning|afternoon|evening)|(?:this |next )?(?:${WEEKDAY}))s? (?<rest>.+)$`,
  ),
  /** "Four oclock", "4 pm meeting" */
  HOUR_FIRST = new RegExp(
    `^(?<on>(?:half past |quarter (?:past|to) )?[\\p{L}\\d:]+ ?(?:oclock|am|pm))(?: (?<rest>.+))?$`,
    'u',
  ),
  TIME_LAST = new RegExp(`^(?<rest>.+?) (?<on>${A_TIME_BETWEEN})$`, 'u'),
  MINE = /^(?:my|the|our|a|an) /,
  NEXT = /^next /,
  /** What a thing in a calendar is called when somebody doesn't say which. */
  ANY = new Set('meeting meetings appointment event thing call one session talk'.split(' ')),
  SMALL = new Set('a an and at for in of on our my the to with'.split(' ')),
  /** Kakite keeps these itself, and a page or a window isn't in anybody's calendar. */
  ISNT = /\b(?:alarms?|timers?|reminders?|routines?|windows?|files?|folders?|pages?|cards?|cursor|text|words?)\b/,
  /** Another sentence, or more than one thing. */ NOT_A_NAME =
    /\b(?:all|both|each|every|everything|it|this|that|these|those|them|him|her|i|if|because|so|then|what|who)\b/
const AGAIN = new RegExp(String.raw`\b${AGAIN_AND_AGAIN}`, 'u'),
  MOST_WORDS = 8

const small = (said: string) =>
  said
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[.?!,]+(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Nothing when it isn't about moving one thing to one time. */
export function movesIn(said: string): Move | undefined {
  const all = small(said),
    to = TO.exec(all)?.groups,
    by = to ? undefined : BY.exec(all)?.groups
  if ((!to && !by) || AGAIN.test(all)) return undefined
  const its = calledIn((to ?? by)!.what!)
  if (!its) return undefined
  const { from } = to ?? {}
  if (from && its.on) return undefined
  const on = from ?? its.on,
    rest = { ...its, ...(on && { on }) }
  if (to) return { ...rest, to: { at: to.to! } }
  const way = `${by!.verb} ${by!.end ?? by!.way ?? ''}`
  return LATER.test(way) || EARLIER.test(way)
    ? { ...rest, to: { in: by!.long!, isBack: EARLIER.test(way) } }
    : undefined
}
function calledIn(what: string): Omit<Move, 'to'> | undefined {
  let rest = what.replace(MINE, '')
  const isNext = NEXT.test(rest) && !DAY_FIRST.test(rest)
  rest = rest.replace(isNext ? NEXT : /^$/, '')
  const first = DAY_FIRST.exec(rest)?.groups,
    hour = first ? undefined : HOUR_FIRST.exec(rest)?.groups,
    last = first || hour ? undefined : TIME_LAST.exec(rest)?.groups,
    on = (first ?? hour ?? last)?.on
  rest = (on ? ((first ?? hour ?? last)!.rest ?? '') : rest).replace(MINE, '')
  if (ISNT.test(rest) || NOT_A_NAME.test(rest) || rest.split(' ').length > MOST_WORDS) return undefined
  const words = rest.split(/[^\p{L}\p{N}]+/u).filter((one) => one && !SMALL.has(one)),
    called = words.filter((one) => !ANY.has(one)),
    isAny = called.length === 0
  return isAny && !on && !isNext ? undefined : { called, isAny, isNext, ...(on && { on }) }
}

const DAY_MS = 86_400_000,
  /** What has a name and no day is somewhere in the next days. */ LOOKS_AHEAD = 8
/** What has to be read for it. Nothing when nobody can tell which day they mean. */
export function toRead({ on = '' }: Move, here: At): Span | undefined {
  if (!HAS_A_DAY.test(on)) return { from: here.now, until: here.now + LOOKS_AHEAD * DAY_MS }
  const day = askedIn(atThe(on), here)[0]?.day
  return day ? wholeDay(day, here.zone) : undefined
}

const stem = (word: string) => (word.length > 3 ? word.replace(/s$/, '') : word),
  wordsOf = (said: string) =>
    small(said)
      .split(/[^\p{L}\p{N}]+/u)
      .filter((one) => one && !SMALL.has(one) && !ANY.has(one))
      .map(stem)
/** "Lunch with Maya" is lunch, and the thing with Maya. */
function isCalled({ title, who = [], from }: Event, called: readonly string[]) {
  const said = called.map(stem),
    name = wordsOf(title ?? ''),
    people = [...who, ...(from ? [from] : [])].flatMap((one) => wordsOf(one.name)),
    all = new Set([...name, ...people])
  return said.every((one) => all.has(one)) || (name.length > 0 && name.every((one) => said.includes(one)))
}
const hourAt = (at: number, zone: string) => (partsNow(new Date(at), zone) % DAY_MS) / 3_600_000,
  /** It stands there already, so "my ten o'clock" can be in the morning, even when it's evening now. */
  SAYS_HALF = /\b(?:am|pm|noon|midnight|morning|afternoon|evening|tonight)\b|\d(?:am|pm)\b/,
  atThe = (said: string) =>
    /^(?:at|on|noon|midnight|today|tomorrow|tonight|this|next)\b/.test(said) ||
    new RegExp(`^(?:${WEEKDAY})\\b`).test(said)
      ? said
      : `at ${said}`

/** The one they mean: it isn't over, it's theirs to move, and nothing else that day is called the same. */
export function whichOne(
  { called, isAny, isNext, on, to }: Move,
  events: readonly Event[],
  here: At,
): Event | undefined {
  const { now, zone } = here,
    said = on ? askedIn(atThe(on), here) : [],
    half = on && SAYS_HALF.test(on) ? 24 : 12,
    hours = said.flatMap(({ at }) => (at ? [hourAt(Date.parse(at), zone) % half] : [])),
    day = on && HAS_A_DAY.test(on) ? said[0]?.day : undefined,
    dayOf = (one: Event) => dayThere(new Date(one.start), zone),
    all = events
      .filter((one) => isTheirsToDo(one) && !isWholeDay(one) && spanIn(one, zone).until > now)
      .filter((one) => isCalled(one, called))
      .filter((one) => !hours.length || hours.includes(hourAt(Date.parse(one.start), zone) % half))
      .filter((one) => !day || dayOf(one) === day)
      .toSorted(
        (a, b) => Date.parse(a.start) - Date.parse(b.start) || Number(b.isTheirs ?? 0) - Number(a.isTheirs ?? 0),
      )
      // The same one can lie in two of their calendars.
      .filter((one, i, them) => them.findIndex(({ id, start }) => id === one.id && start === one.start) === i),
    [first] = all
  if (!first) return undefined
  if (isNext) return first
  const thatDay = all.filter((one) => dayOf(one) === dayOf(first))
  if (thatDay.length > 1) return undefined
  // "Move lunch to Friday at two", and there's a lunch on Friday already. Nobody knows if that's the one.
  const goes = 'at' in to && HAS_A_DAY.test(to.at) ? askedIn(atThe(to.at), here)[0]?.day : undefined
  if (goes && !on && dayOf(first) !== goes && all.some((one) => dayOf(one) === goes)) return undefined
  return isAny && !on ? undefined : first
}

/** So much nearer than the other one that nobody would mean that. */
const CLEARLY = 3
/** Where it goes, when it stands where `event` says. Nothing when that isn't certain, or when it stands there already. */
export function goesTo({ to }: Move, { start, end }: Pick<Event, 'start' | 'end'>, here: At) {
  const [from, until] = [Date.parse(start), Date.parse(end)],
    at = startOf(to, from, here)
  return at === undefined || at === from || at <= here.now
    ? undefined
    : { start: new Date(at), end: new Date(at + until - from) }
}
function startOf(to: Move['to'], from: number, here: At): number | undefined {
  const { now, zone } = here
  if ('in' in to) {
    const [its] = askedIn(`in ${to.in}`, here),
      back = to.isBack ? -1 : 1
    if (its?.at) return from + back * (Date.parse(its.at) - now)
    return its && onDay(from, dayAfter(from, back * daysTo(its, here), zone), zone)
  }
  const hasDay = HAS_A_DAY.test(to.at),
    day = new Date(from).toLocaleDateString('en-GB', { timeZone: zone, day: 'numeric', month: 'long' }),
    could = askedIn(hasDay ? atThe(to.at) : `on ${day} ${atThe(to.at)}`, here)
  if (could.length === 1 && !could[0]!.at) return could[0]!.part ? undefined : onDay(from, could[0]!.day, zone)
  const was = hourAt(from, zone),
    far = (at: number) => Math.abs(hourAt(at, zone) - was),
    [near, other] = could.flatMap(({ at }) => (at ? [Date.parse(at)] : [])).toSorted((a, b) => far(a) - far(b))
  return near !== undefined && (other === undefined || far(other) - far(near) >= CLEARLY) ? near : undefined
}
const noonOf = (day: string) => Date.parse(`${day}T12:00Z`)
const daysTo = ({ day }: Asked, { now, zone }: At) =>
  Math.round((noonOf(day) - noonOf(dayThere(new Date(now), zone))) / DAY_MS)
const dayAfter = (from: number, days: number, zone: string) =>
  new Date(noonOf(dayThere(new Date(from), zone)) + days * DAY_MS).toISOString().slice(0, 10)
/** The same hour on another day, also when a clock changes in between. */
const onDay = (from: number, day: string, zone: string) =>
  momentThere(`${day}T${new Date(partsNow(new Date(from), zone)).toISOString().slice(11, 16)}`, zone)?.getTime()
