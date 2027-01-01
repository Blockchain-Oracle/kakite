// A day as a strip: what's in it, side by side, from eight in the morning to eleven at night. All in parts of its width, so whoever draws it only has to draw.
import { partsNow } from '../zones.ts'
import { wholeDay, type Span } from './asked.ts'
import { keyOf, type Event } from './event.ts'
import { eventsIn, isTheirsToDo, isWholeDay, meets, spanIn } from './free.ts'
import { nameOf } from './says.ts'

const HOUR_MS = 3_600_000,
  /** What a strip shows, unless something lies outside of it. */ FROM = 8,
  UNTIL = 23,
  /** An hour stands below every so many. */ EVERY = 4,
  /** How high the font is, and the room around a name. They go with the strip's width, so they're parts of it at the notch, on a page and on a phone. */
  A_LINE = 0.042,
  ROOM = 0.026,
  /** How wide the letters are, measured in the font they're written in. */
  WIDTHS: readonly [RegExp, number][] = [
    [/[iIl.,:;’'|! ]/, 0.27],
    [/[ftrj1()/-]/, 0.37],
    [/[szcaJ]/, 0.5],
    [/[mMwW]/, 0.86],
    [/[A-Z&]/, 0.68],
    [/[\u2e80-\uffef]/, 1],
  ],
  OTHERS = 0.57
type Place = { left: number; width: number }
/** A name that's cut off is worse than none, and it stands above the strip as well. */
export const fitsIn = (name: string, { width }: Pick<Place, 'width'>) =>
  [...name].reduce((wide, letter) => wide + (WIDTHS.find(([its]) => its.test(letter))?.[1] ?? OTHERS), 0) * A_LINE +
    ROOM <=
  width
export type Bar = Place & {
  key: string
  name: string
  /** With one other person it's their face. */ face?: string
  /** Its name doesn't fit in. */ isShort?: true
  /** Two at the same time lie under each other. */ lane?: 0 | 1
  /** They said maybe, or nothing yet, or it takes no time. */ isLight?: true
  /** It's the one they're asking about, or what's in the way. */ isIt?: true
  /** It slides from there to its place. */ was?: Place
}
export type Strip = {
  day: string
  bars: Bar[]
  /** "8", "12", "16", "20", and the hour it's about. */ hours: { says: string; left: number; isIt?: true }[]
  /** The time it's about. The line stops where it begins. */ mark?: Place
}

const TWELVE = () => new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 === true
export function stripOf(
  day: string,
  events: readonly Event[],
  zone: string,
  {
    marks,
    its: ones = [],
    moved,
  }: { marks?: Span | undefined; its?: readonly Event[]; moved?: { event: Event; was: Span } } = {},
  isTwelve = TWELVE(),
): Strip {
  const whole = wholeDay(day, zone),
    its = eventsIn(
      events.filter((event) => isTheirsToDo(event) && !isWholeDay(event)),
      whole,
      zone,
    ).map((event) => ({ event, span: spanIn(event, zone) })),
    /** Hours on the wall, and never outside of this day. */
    hourOf = (at: number) =>
      at <= whole.from ? 0 : at >= whole.until ? 24 : (partsNow(new Date(at), zone) % (24 * HOUR_MS)) / HOUR_MS,
    was = moved && meets(moved.was, whole) ? [moved.was] : [],
    spans = [...its.map(({ span }) => span), ...was, ...(marks ? [marks] : [])],
    from = Math.min(FROM, ...spans.map((span) => Math.floor(hourOf(span.from)))),
    until = Math.max(UNTIL, ...[...its.map(({ span }) => span), ...was].map((span) => Math.ceil(hourOf(span.until)))),
    at = (hour: number) => (hour - from) / (until - from),
    place = (span: Span): Place => {
      const [starts, ends] = [hourOf(span.from), Math.min(hourOf(span.until), until)]
      return { left: at(starts), width: at(ends) - at(starts) }
    },
    says = (hour: number) => {
      const [whole_, minutes] = [Math.floor(hour), Math.round((hour % 1) * 60)],
        shown = isTwelve ? whole_ % 12 || 12 : whole_
      return minutes ? `${shown}:${String(minutes).padStart(2, '0')}` : String(shown)
    },
    bars = its.map(({ event, span }, i): Bar => {
      const beside = its.findIndex((one, j) => j !== i && one.span.from < span.until && one.span.until > span.from),
        name = nameOf(event),
        [who, ...more] = event.who ?? [],
        face = who && !more.length ? who.name : undefined
      return {
        key: keyOf(event),
        name,
        ...place(span),
        ...(face && beside < 0 && { face }),
        ...((beside >= 0 || !fitsIn(name, place(span))) && !(face && beside < 0) && { isShort: true as const }),
        ...(beside >= 0 && { lane: (i % 2) as 0 | 1 }),
        ...((event.isFree || event.says) && { isLight: true as const }),
        ...(ones.includes(event) && { isIt: true as const }),
        ...(event === moved?.event && was[0] && { was: place(was[0]) }),
      }
    }),
    it = marks && hourOf(marks.from),
    hours = Array.from({ length: Math.floor((until - from) / EVERY) + 1 }, (_, i) => from + i * EVERY)
      // The one it's about makes room for itself.
      .filter((hour) => hour < until && (it === undefined || Math.abs(hour - it) > 1.7))
      .map((hour) => ({ says: says(hour), left: at(hour) }))
  return {
    day,
    bars,
    hours: it === undefined ? hours : [...hours, { says: says(it), left: at(it), isIt: true as const }],
    ...(marks && { mark: place(marks) }),
  }
}
