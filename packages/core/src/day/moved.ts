// Something in their calendar that has another time now, or will have: where it stood, and where it goes. In the strip it slides from one to the other.
import { capital } from '../memory/until.ts'
import { firstName } from '../memory/who.ts'
import { saysDay } from '../sentence/when/says.ts'
import type { At } from '../deeds/deed.ts'
import { dayThere } from '../zones.ts'
import type { Span } from './asked.ts'
import type { Beside } from './beside-letter.ts'
import type { Event } from './event.ts'
import { usuallyMs } from './how-long.ts'
import { rowOf } from './rows.ts'
import { clockOf, hourInWords, nameOf, thingsIn } from './says.ts'
import { stripOf } from './strip.ts'

export type Stood = { at: string; until?: string }
/** What's saved with the step, and on its card. */
export type Moved = {
  name: string
  from: Stood
  to: Stood
  /** Whoever else is in it. */ who?: string[]
}

/** "Lunch with Maya" is only lunch, for Maya. */
export function shortName({ name, who = [] }: Pick<Moved, 'name' | 'who'>) {
  const its = nameOf({ title: name }),
    [only, ...more] = who,
    first = only && !more.length ? firstName(only).replace(/[^\p{L}\p{N}]/gu, '.') : '',
    short = first && its.replace(new RegExp(String.raw`\s+with\s+${first}(?![\p{L}\p{N}]).*$`, 'iu'), '')
  return short || its
}

/** "Lunch at two, not at one.", "Lunch on Friday, not tomorrow.": what whoever is in it hears. */
export function movedSays(moved: Moved, here: At) {
  const { zone } = here,
    [was, is] = [new Date(moved.from.at), new Date(moved.to.at)],
    isOtherDay = dayThere(was, zone) !== dayThere(is, zone),
    hour = (at: Date) => `at ${hourInWords(+at, zone)}`,
    isOtherHour = hour(was) !== hour(is),
    day = (at: Date) => {
      const its = saysDay(at, here)
      return !its ? 'today' : its.toLowerCase() === 'tomorrow' ? 'tomorrow' : `on ${its}`
    },
    says = (at: Date) => [isOtherDay && day(at), isOtherHour && hour(at)].filter(Boolean).join(' ')
  return `${capital(shortName(moved) || 'It')} ${says(is)}, not ${says(was)}.`
}

const spanOf = ({ at, until }: Stood, name: string): Span => {
  const from = Date.parse(at)
  return { from, until: until ? Date.parse(until) : from + usuallyMs(name) }
}
const isAt = ({ title, start }: Event, { name, from, to }: Moved) =>
  title === name && [from, to].some(({ at }) => Date.parse(at) === Date.parse(start))
/** The day it's on now. `isBack`: it was taken back. */
export const dayOfMoved = ({ from, to }: Moved, zone: string, isBack = false) =>
  dayThere(new Date((isBack ? from : to).at), zone)
/** "Lunch, 14:00", with the rest of that day around it. Their calendar was read a moment ago, and may have it in either place. */
export function besideMoved(moved: Moved, events: readonly Event[], { zone }: At, isBack = false): Beside {
  const { name, from, to, who = [] } = moved,
    [was, is] = (isBack ? [to, from] : [from, to]).map((one) => spanOf(one, name)) as [Span, Span],
    known = events.find((one) => isAt(one, moved)),
    it: Event = {
      ...(known ?? {
        id: 'moved',
        at: '',
        app: '',
        title: name,
        ...(who.length && { who: who.map((one) => ({ name: one })) }),
      }),
      // Always the same one, also once their calendar has answered: otherwise it would go there twice.
      id: 'moved',
      at: '',
      inside: '',
      start: new Date(is.from).toISOString(),
      end: new Date(is.until).toISOString(),
    },
    all = [...events.filter((one) => !isAt(one, moved)), it],
    day = dayOfMoved(moved, zone, isBack),
    about = `${shortName(moved)}, ${clockOf(is.from, zone)}`
  return {
    about,
    strip: stripOf(day, all, zone, { moved: { event: it, was } }),
    told: [
      about,
      ...thingsIn({ day }, all, zone)
        .map((event) => rowOf(event, zone))
        .map(({ hour, says }) => [hour, says].filter(Boolean).join(', ')),
    ].join('. '),
  }
}
