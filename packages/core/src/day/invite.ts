// Somebody asks them to come to something. They wait for an answer like whoever wrote a letter, so it lies between those: who, what and when.
import type { At } from '../deeds/deed.ts'
import type { Thread } from '../inbox/thread.ts'
import { whichDays } from '../kept/every.ts'
import { listed } from '../listed.ts'
import { firstName } from '../memory/who.ts'
import { wordsFor } from '../number-words.ts'
import { saysDay } from '../sentence/when/says.ts'
import { dayThere, partsNow } from '../zones.ts'
import type { Span } from './asked.ts'
import type { Event } from './event.ts'
import { isWholeDay, spanIn } from './free.ts'
import { askedSays, hourInWords, inSentence, nameOf } from './says.ts'

const HOUR_MS = 3_600_000,
  DAY_MS = 24 * HOUR_MS
/** So far ahead somebody looks for them. */
export const INVITES_MS = 60 * DAY_MS

const midnight = (at: number, zone: string) => {
  const wall = partsNow(new Date(at), zone)
  return wall - (((wall % DAY_MS) + DAY_MS) % DAY_MS)
}
/** "Every Tuesday", "Every weekday". Nothing when it isn't as plain as that. */
function everyOf(all: readonly Event[], zone: string) {
  const starts = all.map((event) => spanIn(event, zone).from),
    on = new Set(starts.map((at) => midnight(at, zone))),
    days = [...new Set([...on].map((day) => new Date(day).getUTCDay()))],
    clocks = new Set(starts.map((at) => new Date(partsNow(new Date(at), zone)).toISOString().slice(11, 16))),
    last = Math.max(...on)
  for (let day = Math.min(...on); day <= last; day += DAY_MS)
    if (days.includes(new Date(day).getUTCDay()) && !on.has(day)) return undefined
  return clocks.size === 1 ? whichDays({ at: [...clocks][0]!, ...(days.length < 7 && { days }) }) : undefined
}
/** "Friday", "Tuesday to Thursday", "5 to 7 January". Two days are both said the same way. */
function wholeSays({ from, until }: Span, here: At) {
  const day = (at: number) => saysDay(new Date(at), here),
    date = (at: number, how: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) =>
      new Intl.DateTimeFormat('en-GB', { ...how, timeZone: here.zone }).format(at),
    month = (at: number) => date(at, { month: 'long' }),
    first = askedSays({ day: dayThere(new Date(from), here.zone) }, here)
  if (date(from) === date(until)) return first
  // "5 January" begins with its number, a name of a day doesn't.
  if (!/^\d/.test(day(until))) return `${first} to ${day(until)}`
  return `${month(from) === month(until) ? date(from, { day: 'numeric' }) : date(from)} to ${date(until)}`
}
type Asks = Pick<Event, 'title' | 'start' | 'end'>
/** "Tuesday at half past twelve", "Every Monday at nine", "Tuesday to Thursday". */
function whenSays(event: Asks, { every, isAgain }: How, here: At) {
  const { from, until } = spanIn(event, here.zone),
    day = dayThere(new Date(from), here.zone)
  if (isWholeDay(event)) return wholeSays({ from, until: until - HOUR_MS }, here)
  if (every) return `${every} at ${hourInWords(from, here.zone)}`
  return `${askedSays({ day, at: event.start }, here)}${isAgain ? ', and again after that' : ''}`
}
type How = { /** "Every Tuesday" */ every?: string | undefined; /** It isn't the only one. */ isAgain: boolean }
/** "Lunch with the whole team, Tuesday at half past twelve.": what somebody asks with it. */
export function asksFor(event: Asks, how: How, here: At) {
  const title = nameOf(event),
    when = whenSays(event, how, here)
  return !title ? `${when}.` : /[.!?]$/.test(title) ? `${title} ${when}.` : `${title}, ${inSentence(when)}.`
}
function asThread(event: Event, series: readonly Event[], here: At): Thread {
  const { at, app, id, from, askedAt } = event,
    title = nameOf(event),
    isAgain = series.length > 1
  return {
    // All of them are answered with one yes.
    id: (isAgain && event.series) || id,
    at,
    app,
    ...(title && { about: title }),
    said: [
      {
        // Moved to another time it's a new question.
        id: `${id} ${event.start}`,
        by: from!,
        at: askedAt ?? new Date(here.now).toISOString(),
        words: asksFor(event, { isAgain, ...(isAgain && { every: everyOf(series, here.zone) }) }, here),
      },
    ],
    invites: event,
  }
}
/** What they haven't answered yet. One that comes again and again is one question. */
export function invitesIn(events: readonly Event[], here: At): Thread[] {
  const open = new Map(
      events
        .filter(
          (event) =>
            event.says === 'waits' && event.from && !event.isPublic && spanIn(event, here.zone).until > here.now,
        )
        // The same one can lie in two calendars of theirs.
        .map((event) => [`${event.at} ${event.id}`, event]),
    ),
    groups = Map.groupBy(
      [...open.values()].toSorted((a, b) => spanIn(a, here.zone).from - spanIn(b, here.zone).from),
      ({ at, id, series }) => `${at} ${series ?? id}`,
    )
  return [...groups.values()].map((all) => asThread(all[0]!, all, here))
}

/** Longer than that it's an address, and nobody reads that beside a name. */
const MOST_PLACE = 36,
  NO_PLACE = /https?:|www\.|\b(?:zoom|teams|webex|google meet|skype|online|virtual)\b/i,
  MOST_NAMED = 2
/** "invites you and Sam · Café Neo" */
export function invitesSays({ who = [], from, where = '' }: Event) {
  const others = who.filter(({ name, address }) => (address ? address !== from?.address : name !== from?.name)),
    isNamed = others.length <= MOST_NAMED && others.every(({ name }) => !name.includes('@')),
    place = where.split(/[,\n]/)[0]!.trim(),
    you = !others.length
      ? 'you'
      : isNamed
        ? listed(['you', ...others.map(({ name }) => firstName(name))])
        : `you and ${others.length === 1 ? 'one other' : `${wordsFor(others.length)} others`}`
  return [`invites ${you}`, place && place.length <= MOST_PLACE && !NO_PLACE.test(where) && place]
    .filter(Boolean)
    .join(' · ')
}

/** An invitation comes as an email too. Where their calendar was looked through, it says that already, and knows if they answered. */
export const withoutMails = (all: readonly Thread[], isSeen: (at: string) => boolean, now: number) =>
  all.filter(({ said, at }) => {
    const { isInvite, inviteDay } = said.at(-1)!
    return !isInvite || !isSeen(at) || (inviteDay && Date.parse(inviteDay) > now + INVITES_MS - DAY_MS)
  })
