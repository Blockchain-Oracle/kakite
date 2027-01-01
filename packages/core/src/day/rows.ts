// What stands under the strip: who they see and where it is. What the strip says already isn't said twice.
import { spanOf, type Asked } from './asked.ts'
import { keyOf, type Event } from './event.ts'
import { eventsIn, isWholeDay, spanIn } from './free.ts'
import { clockOf, nameOf, thingsIn } from './says.ts'
import { firstName } from '../memory/who.ts'

export type Row = {
  key: string
  /** Whose face stands beside it. */ face?: string
  /** Without a face the hour stands there. */ hour?: string
  says: string
  small: string
  /** Its name can be read in the strip, and there's no more to it. */ isInStrip?: true
}
const NO_NAME = 'Something without a name',
  /** So many names, and then a number. */ MOST_NAMED = 2
const namesOf = (who: NonNullable<Event['who']>) => {
  const names = who.slice(0, MOST_NAMED).map(({ name }) => name),
    more = who.length - names.length
  return more > 0 ? `${names.join(', ')} and ${more} more` : names.join(' and ')
}
const holds = (words: string, name: string) => words.toLowerCase().includes(name.toLowerCase())

/** `isShort`: its name doesn't fit into the strip. `isSaid`: the answer names it already, so this is who's there and where. */
export function rowOf(event: Event, zone: string, { isShort = false, isSaid = false } = {}): Row {
  const { who = [], where, says, from, calendar } = event,
    title = nameOf(event),
    [one, ...others] = who,
    // "Priya, 10:00", and under it what it's about. With more of them it's the thing that has the name.
    people = one && namesOf(who),
    isAbout = one !== undefined && !others.length && !holds(title, firstName(one.name)),
    name = isSaid ? (people ?? where ?? '') : (isAbout ? one.name : title) || NO_NAME,
    face = others.length ? undefined : one?.name,
    clock = isWholeDay(event) ? '' : clockOf(spanIn(event, zone).from, zone),
    small = [
      !isSaid && isAbout && title,
      !isSaid && !isAbout && one && !holds(title, firstName(one.name)) && people,
      name !== where && where,
      says === 'waits'
        ? from
          ? `${from.name} invites you`
          : 'You haven’t answered yet'
        : says === 'maybe' && 'You said maybe',
      calendar,
    ].filter((its) => typeof its === 'string' && its !== '')
  return {
    key: keyOf(event),
    ...(face ? { face } : { hour: clock || 'All day' }),
    says: face && clock && !isSaid ? `${name}, ${clock}` : name,
    small: small.join(' · '),
    ...(!small.length && !one && !isShort && !isWholeDay(event) && { isInStrip: true as const }),
  }
}
/** `shorts`: what the strip has no room for. */
export const rowsOf = (asked: Asked, events: readonly Event[], zone: string, shorts: ReadonlySet<string>) =>
  [
    ...thingsIn(asked, events, zone),
    // A holiday is nothing they have to do, and still good to know.
    ...eventsIn(
      events.filter(({ isPublic }) => isPublic),
      spanOf(asked, zone),
      zone,
    ),
  ].map((event) => rowOf(event, zone, { isShort: shorts.has(keyOf(event)) }))

/** Whatever begins next, and not what goes on already. */
export const nextIn = (events: readonly Event[], now: number, zone: string) =>
  events
    .filter((event) => !event.isPublic && !isWholeDay(event) && spanIn(event, zone).from > now)
    .toSorted((a, b) => Date.parse(a.start) - Date.parse(b.start))[0]
