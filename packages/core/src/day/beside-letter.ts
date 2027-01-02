// What stands under a letter that names a time: the strip of that day, and whether it's free. "You’re free at seven", "You have Yoga then".
import type { At } from '../deeds/deed.ts'
import { capital } from '../memory/until.ts'
import type { Answer } from './answer.ts'
import { spanOf, type Asked } from './asked.ts'
import type { Event } from './event.ts'
import { maybeMs } from './how-long.ts'
import { rowOf } from './rows.ts'
import { freeSays, hourInWords, thingsIn, thingsSay } from './says.ts'
import { stripOf } from './strip.ts'
import { partsNow } from '../zones.ts'

const HOUR_MS = 3_600_000,
  DAY_MS = 24 * HOUR_MS
export type Beside = Pick<Answer, 'about' | 'strip' | 'isFree' | 'told'> & {
  /** It's in their calendar now. Its name, when the box has room for it. */ put?: string
  /** They surely have something else then. */ isTaken?: true
}
const hourOf = (at: number, zone: string) => (partsNow(new Date(at), zone) % DAY_MS) / HOUR_MS

export function besideLetter(asked: Asked, events: readonly Event[], here: At & { isSure: boolean }): Beside {
  const { zone, isSure } = here,
    { day, at, part, meal } = asked,
    told = thingsIn({ day }, events, zone)
      .map((event) => rowOf(event, zone))
      .map(({ hour, says }) => [hour, says].filter(Boolean).join(', '))
      .join('. ')
  // Only a day: what's on it is all there is to say.
  if (!at && !part && !meal) return { about: thingsSay(asked, events, here), strip: stripOf(day, events, zone), told }
  const { says, is, marks, by } = freeSays(asked, events, here),
    isFree = is === 'free' || is === 'partly',
    free = marks && {
      from: marks.from,
      until: Math.min(marks.until, at ? marks.from + maybeMs(hourOf(marks.from, zone)) : Infinity),
    },
    about =
      at && is === 'free' && isSure
        ? `You’re free at ${hourInWords(Date.parse(at), zone)}`
        : capital(says.replace(/^(?:No|Maybe|Yes)[,.] /, '').replace(/\.$/, ''))
  return {
    // "All afternoon", "the rest of the day"
    about: /^(?:All|The rest) /.test(about) ? `You’re free ${about.charAt(0).toLowerCase()}${about.slice(1)}` : about,
    strip: stripOf(day, events, zone, {
      marks: isFree || !at ? free : spanOf(asked, zone),
      ...(!isFree && { its: by }),
    }),
    ...(isFree && isSure && { isFree }),
    ...(is === 'taken' && { isTaken: true as const }),
    told,
  }
}
/** Until their calendar has answered: the day it's about, with nothing said about it. */
export const unknownDay = (asked: Asked, zone: string) => stripOf(asked.day, [], zone)
