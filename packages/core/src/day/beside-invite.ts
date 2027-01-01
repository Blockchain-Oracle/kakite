// What stands under an invitation: that day of theirs, whether they're free then, and the next time they would be.
import type { At } from '../deeds/deed.ts'
import { firstName } from '../memory/who.ts'
import { dayThere, partsNow } from '../zones.ts'
import { wholeDay, type Span } from './asked.ts'
import { besideLetter, type Beside } from './beside-letter.ts'
import type { Event } from './event.ts'
import { freeIn, isWholeDay, spanIn, takenIn } from './free.ts'
import { clockOf, hourInWords, nameOf, takenSays } from './says.ts'
import { fitsIn, stripOf } from './strip.ts'

const HOUR_MS = 3_600_000,
  HALF_MS = HOUR_MS / 2
type Here = At & { isSure: boolean }
/** Their calendar has it already, and it can't be in its own way. */
const withoutIt = (events: readonly Event[], { at, id, series }: Event) =>
  events.filter((event) => event.at !== at || (event.id !== id && (!series || event.series !== series)))
export const dayOfInvite = (event: Event, zone: string) => dayThere(new Date(spanIn(event, zone).from), zone)

export function besideInvite(event: Event, events: readonly Event[], here: Here): Beside {
  const { zone, isSure } = here,
    day = dayOfInvite(event, zone),
    others = withoutIt(events, event)
  if (isWholeDay(event)) return besideLetter({ day }, others, here)
  const marks = spanIn(event, zone),
    its = takenIn(others, marks, zone),
    { told } = besideLetter({ day }, others, here)
  return {
    about: its.length ? takenSays(its) : isSure ? 'You’re free then' : 'I see nothing then',
    strip: stripOf(day, others, zone, { marks, its }),
    ...(!its.length && isSure && { isFree: true as const }),
    told,
  }
}
/** "Lunch with the whole team" is only lunch, once everybody knows who's there. */
function whatIn(event: Event) {
  const name = nameOf(event),
    people = [event.from, ...(event.who ?? [])].flatMap((one) => (one ? [firstName(one.name).toLowerCase()] : [])),
    [, what, who = ''] = /^(.+?) with (.+)$/i.exec(name) ?? []
  return what && (WITH_ALL.test(who) || people.includes(firstName(who).toLowerCase())) ? what : name
}
const WITH_ALL =
  /^(?:(?:the|our) )?(?:(?:whole|entire) )?(?:team|group|family|crew|class|office|everybody|everyone|us|me|all of us)$/i
/** They said yes: "Lunch, 12:30". */
export function besideYes(event: Event, events: readonly Event[], here: Here): Beside {
  const its = besideInvite(event, events, here),
    name = whatIn(event),
    { from } = spanIn(event, here.zone),
    { mark } = its.strip ?? {}
  return {
    strip: its.strip,
    told: its.told,
    about: isWholeDay(event) ? name : `${name}, ${clockOf(from, here.zone)}`,
    put: mark && fitsIn(name, mark) ? name : '',
  }
}

/** By day nobody meets after six, and nobody begins in the evening after ten. */
const DAY_ENDS = 18,
  EVENING_ENDS = 22
/** The first time after it that they have for it, on the same day. None when a calendar didn't answer. */
export function otherTime(event: Event, events: readonly Event[], { now, zone, isSure }: Here): Span | undefined {
  const { from, until } = spanIn(event, zone),
    day = wholeDay(dayThere(new Date(from), zone), zone)
  if (!isSure || isWholeDay(event) || until >= day.until) return undefined
  const ends = new Date(partsNow(new Date(from), zone)).getUTCHours() < DAY_ENDS - 1 ? DAY_ENDS : EVENING_ENDS,
    last = day.until - (24 - ends) * HOUR_MS,
    least = Math.min(until - from, HOUR_MS),
    /** Nobody meets at ten past. */ round = (at: number) =>
      at + ((HALF_MS - (partsNow(new Date(at), zone) % HALF_MS)) % HALF_MS)
  for (const free of freeIn(withoutIt(events, event), { from: Math.max(until, now), until: last }, zone, least)) {
    const starts = round(free.from)
    if (starts + least <= free.until) return { from: starts, until: starts + least }
  }
  return undefined
}
export const otherSays = (time: Span | undefined, zone: string) =>
  time ? `Can we do it at ${hourInWords(time.from, zone)}?` : 'Can we do it another time?'
export function besideOther(event: Event, marks: Span, events: readonly Event[], here: Here): Beside {
  const { told } = besideInvite(event, events, here)
  return {
    about: `You’re free at ${hourInWords(marks.from, here.zone)}`,
    strip: stripOf(dayOfInvite(event, here.zone), withoutIt(events, event), here.zone, { marks }),
    isFree: true,
    told,
  }
}
