// "When can I have lunch with Maya next week?": up to three times that are free in their calendars, each on another day. What somebody would pick by hand: the usual hour for it, and not all on the days right behind each other.
import type { At } from '../deeds/deed.ts'
import { DAY_MS, isoOf } from '../sentence/when/words.ts'
import { momentThere } from '../zones.ts'
import type { Event } from './event.ts'
import { takenIn } from './free.ts'
import { usuallyMs } from './how-long.ts'
import { isOneDay, type Range } from './range.ts'

const HOUR_MS = 3_600_000,
  /** Nobody meets at ten past. */ STEP = 0.5,
  /** Whoever is asked has to see it first, and get there. */ SOONEST_MS = 3 * HOUR_MS,
  /** More than that, and nobody compares them. */ MOST_TIMES = 3

/** When it usually begins, and between which hours it may. In hours of the day. */
type Hours = {
  usual: number
  from: number
  until: number
  /** People do it between other things, so Saturday and Sunday only come when there's nothing else. */ onWorkdays?: true
  /** Its name says when it is, whatever part of the day they named. */ isFixed?: true
}
const KINDS: readonly [RegExp, Hours][] = [
    [/\bbreakfast\b/, { usual: 9, from: 8, until: 10, onWorkdays: true, isFixed: true }],
    [/\bbrunch\b/, { usual: 11, from: 10, until: 12, isFixed: true }],
    [/\blunch\b/, { usual: 13, from: 12, until: 14, onWorkdays: true, isFixed: true }],
    [
      /\b(?:dinner|supper|drinks?|pub|bar|party|concert|opera|theat(?:er|re)|cinema|film|movies?)\b/,
      { usual: 19, from: 18, until: 20.5, isFixed: true },
    ],
    [/\b(?:meeting|interview|appointment)\b/, { usual: 10, from: 9, until: 17, onWorkdays: true }],
    [/\b(?:call|talk|speak|chat)\b/, { usual: 16, from: 9, until: 19, onWorkdays: true }],
  ],
  ANYTHING: Hours = { usual: 15, from: 10, until: 19 },
  PARTS: Record<NonNullable<Range['part']>, Hours> = {
    morning: { usual: 10, from: 9, until: 11.5 },
    afternoon: { usual: 15, from: 13, until: 17.5 },
    evening: { usual: 19, from: 18, until: 20.5 },
    night: { usual: 20, from: 19, until: 21 },
  }
function hoursOf(what: string, part: Range['part']): Hours {
  const its = KINDS.find(([kind]) => kind.test(what))?.[1] ?? ANYTHING
  return part && !its.isFixed ? { ...PARTS[part], ...(its.onWorkdays && { onWorkdays: true }) } : its
}

/** `day`: "2027-01-05". The rest is two moments. */
export type FreeTime = { day: string; from: number; until: number }
type Found = FreeTime & { /** So many hours beside the usual one. */ beside: number }

const clock = (hour: number) => `${String(Math.floor(hour)).padStart(2, '0')}:${hour % 1 ? '30' : '00'}`
function daysIn({ from, to }: Range) {
  const first = Date.parse(from)
  return Array.from({ length: Math.round((Date.parse(to) - first) / DAY_MS) + 1 }, (_, i) => isoOf(first + i * DAY_MS))
}
const isWeekend = (day: string) => [0, 6].includes(new Date(day).getUTCDay())
/** As far from each other as they go, the first and the last one among them. */
const spread = <T>(all: readonly T[], most: number) =>
  all.length <= most
    ? [...all]
    : most === 1
      ? [all[0]!]
      : Array.from({ length: most }, (_, i) => all[Math.floor((i * (all.length - 1)) / (most - 1))]!)
/** The ones closest to the usual hour, and of equally good ones those that lie apart. */
function best(all: readonly Found[], most: number): Found[] {
  if (all.length <= most) return [...all]
  const last = all.map(({ beside }) => beside).toSorted((a, b) => a - b)[most - 1]!,
    sure = all.filter(({ beside }) => beside < last)
  return [
    ...sure,
    ...spread(
      all.filter(({ beside }) => beside === last),
      most - sure.length,
    ),
  ]
}

/** The first one first. With one day it's only the best time of that day. */
export function timesFor(what: string, range: Range, events: readonly Event[], { now, zone }: At): FreeTime[] {
  const { usual, from, until, onWorkdays } = hoursOf(what, range.part),
    long = usuallyMs(what),
    hours = Array.from({ length: Math.round((until - from) / STEP) + 1 }, (_, i) => from + i * STEP).toSorted(
      (a, b) => Math.abs(a - usual) - Math.abs(b - usual) || a - b,
    ),
    found = daysIn(range).flatMap((day): Found[] => {
      for (const hour of hours) {
        const at = momentThere(`${day}T${clock(hour)}`, zone)!.getTime(),
          span = { from: at, until: at + long }
        if (at >= now + SOONEST_MS && !takenIn(events, span, zone).length)
          return [{ day, ...span, beside: Math.abs(hour - usual) }]
      }
      return []
    }),
    most = isOneDay(range) ? 1 : MOST_TIMES,
    first = onWorkdays ? found.filter(({ day }) => !isWeekend(day)) : found,
    picked = best(first, most),
    more = best(
      found.filter((one) => !first.includes(one)),
      most - picked.length,
    )
  return [...picked, ...(picked.length < most ? more : [])]
    .toSorted((a, b) => a.from - b.from)
    .map(({ beside: _, ...time }) => time)
}
