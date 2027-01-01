// One exact time, in the day it's on: whether they're free then, and what's in the way.
import type { At } from '../deeds/deed.ts'
import { dayThere } from '../zones.ts'
import type { Span } from './asked.ts'
import { besideLetter, type Beside } from './beside-letter.ts'
import type { Event } from './event.ts'
import { takenIn } from './free.ts'
import { takenSays } from './says.ts'
import { stripOf } from './strip.ts'

export const dayOfTime = ({ from }: Pick<Span, 'from'>, zone: string) => dayThere(new Date(from), zone)
/** Without every calendar nobody is called free. */
export const freeThen = (isSure: boolean) => (isSure ? 'You’re free then' : 'I see nothing then')

export function besideTime(time: Span, events: readonly Event[], here: At & { isSure: boolean }): Beside {
  const { zone, isSure } = here,
    day = dayOfTime(time, zone),
    its = takenIn(events, time, zone)
  return {
    about: its.length ? takenSays(its) : freeThen(isSure),
    strip: stripOf(day, events, zone, { marks: time, its }),
    ...(!its.length && isSure && { isFree: true as const }),
    told: besideLetter({ day }, events, here).told,
  }
}
