// The whole answer about a day, ready to be drawn: what's said, the strip, and who stands under it.
import { listed } from '../listed.ts'
import { capital } from '../memory/until.ts'
import { whichDay } from '../when.ts'
import { dayThere } from '../zones.ts'
import { spanOf, type Asked } from './asked.ts'
import type { Event } from './event.ts'
import { nextIn, rowOf, rowsOf, type Row } from './rows.ts'
import { askedSays, freeSays, hourInWords, nameOf, thingsIn, thingsSay } from './says.ts'
import { stripOf, type Strip } from './strip.ts'

export type DayAsks = 'has' | 'free' | 'next'
export type Answer = {
  /** When there's more to say than what the strip is about. */ says?: string
  about: string
  strip: Strip
  /** They're free then, and every calendar says so. */ isFree?: true
  rows: Row[]
  /** What the strip shows, for somebody who hears the page. */ told: string
}
type Here = {
  /** When they asked. */ now: number
  zone: string
  /** Every calendar answered, with everything in it. */ isSure: boolean
}

const tells = (events: readonly Event[], zone: string) =>
  events
    .map((event) => rowOf(event, zone))
    .map(({ hour, says, small }) => [hour, says, small].filter(Boolean).join(', '))
    .join('. ')
/** One that's named in the answer: who's there and where, when anybody knows. */
const rest = (event: Event, zone: string) => [rowOf(event, zone, { isSaid: true })].filter(({ says }) => says)

/** Nothing comes back when nothing comes next. */
export function answerTo(
  asks: DayAsks,
  when: Asked | undefined,
  events: readonly Event[],
  here: Here,
): Answer | undefined {
  const { now, zone, isSure } = here
  if (asks === 'next' || !when) {
    const next = nextIn(events, now, zone)
    if (!next) return undefined
    const starts = Date.parse(next.start),
      day = dayThere(new Date(starts), zone)
    return {
      says: nameOf(next) || rowOf(next, zone).says,
      about: `${capital(whichDay(next.start, new Date(now)))} at ${hourInWords(starts, zone)}`,
      strip: stripOf(day, events, zone, { marks: { from: starts, until: Date.parse(next.end) }, its: [next] }),
      rows: rest(next, zone),
      told: tells(thingsIn({ day }, events, zone), zone),
    }
  }
  const told = tells(thingsIn({ day: when.day }, events, zone), zone)
  if (asks === 'free') {
    const { says, is, marks, by } = freeSays(when, events, here),
      isFree = is === 'free' || is === 'partly'
    return {
      says,
      about: askedSays(when, here),
      strip: stripOf(when.day, events, zone, {
        // The line stops at the hour they asked about, also when something began before it.
        marks: isFree || !when.at ? marks : spanOf(when, zone),
        ...(!isFree && { its: by }),
      }),
      ...(isFree && isSure && { isFree }),
      // What's in the way is already said. Who it's with and where isn't.
      rows: by.length === 1 ? rest(by[0]!, zone) : by.map((event) => rowOf(event, zone)),
      told,
    }
  }
  const strip = stripOf(when.day, events, zone),
    shorts = new Set(strip.bars.filter(({ isShort }) => isShort).map(({ key }) => key))
  return { about: thingsSay(when, events, here), strip, rows: rowsOf(when, events, zone, shorts), told }
}

/** Not every calendar could be read to the end. */
export const partlySays = (labels: readonly string[]) =>
  `There’s something in ${listed(labels) || 'your calendar'} I couldn’t read.`
