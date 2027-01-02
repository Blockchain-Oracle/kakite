// Who wrote what, and when, in a window somebody has just opened. A mail page, a chat, an article: nobody tells us which it is, so it's read as a person would, by the name and the time that stand over the words.
// Only for what Kakite may offer by itself. Nothing of it leaves the computer, and whatever isn't clear stays empty.
import type { Piece } from '../../asking/seeing.ts'
import { DAY_MS, isoOf } from '../../sentence/when/words.ts'
import { dayThere, momentThere } from '../../zones.ts'

export type Here = { now: number; zone: string }
/** A piece of the window with words in it. `isSeen`: it's in front of them, and they don't have to scroll to it. */
export type Part = { piece: number; words: string; isSeen: boolean }
export type Message = {
  by?: string | undefined
  at?: number | undefined
  /** What stands over it in large letters. */ about?: Heading | undefined
  parts: Part[]
}
type Heading = { piece: number; words: string }

/* ---------- when it was written ---------- */

/** Longer than this it's a sentence with a time in it, and no stamp. */
const LONGEST_STAMP = 64,
  MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '),
  WEEKDAYS = 'sun mon tue wed thu fri sat'.split(' '),
  MONTH = String.raw`(?<month>jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.?`,
  DAY = String.raw`(?<date>\d{1,2})(?:st|nd|rd|th|\.)?`,
  YEAR = String.raw`(?:,? (?<year>20\d\d))?`,
  WEEKDAY = String.raw`(?:(?<weekday>sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?,? ?)?`,
  /** "4:55 PM", "16:55". A dot could be a price. */
  CLOCK = /(?:^| )(?<hour>\d{1,2})(?::(?<minute>\d\d)(?::\d\d)? ?(?:(?<half>[ap])\.?m\.?)?| ?(?<only>[ap])\.?m\.?)$/,
  DATES = [
    `^${WEEKDAY}${DAY} (?:of )?${MONTH}${YEAR}$`,
    `^${WEEKDAY}${MONTH} ${DAY}${YEAR}$`,
    String.raw`^(?<year>20\d\d)-(?<number>\d\d)-(?<date>\d\d)$`,
  ].map((one) => new RegExp(one)),
  AGO = /^(?:about |over )?(?<count>\d{1,3}|an?|one) ?(?<unit>m|mins?|minutes?|h|hrs?|hours?|d|days?)(?: ago)?$/,
  MINUTE_MS = 60_000

type Stamp = { /** A line for a whole day: what comes under it was written then. */ day?: string; at?: number }

/** The last day with that name, today as well. */
function lastWeekday(name: string, today: string) {
  const was = (new Date(`${today}T00:00Z`).getUTCDay() - WEEKDAYS.indexOf(name) + 7) % 7
  return isoOf(Date.parse(`${today}T00:00Z`) - was * DAY_MS)
}
function dayIn(said: string, today: string): string | undefined {
  if (said === 'today') return today
  if (said === 'yesterday') return isoOf(Date.parse(`${today}T00:00Z`) - DAY_MS)
  const named = /^(sun|mon|tue|wed|thu|fri|sat)[a-z]*$/.exec(said)
  if (named) return lastWeekday(named[1]!, today)
  const its = DATES.map((one) => one.exec(said)?.groups).find(Boolean)
  if (!its) return undefined
  const month = its.number ?? String(MONTHS.indexOf(its.month!.slice(0, 3)) + 1).padStart(2, '0'),
    of = (year: number) => `${year}-${month}-${its.date!.padStart(2, '0')}`,
    now = Date.parse(`${today}T00:00Z`),
    year = Number(its.year ?? today.slice(0, 4)),
    at = Date.parse(`${of(year)}T00:00Z`)
  if (Number.isNaN(at)) return undefined
  // "9 January", and today is the 30th of December: that's what somebody writes about, and not when they wrote it.
  if (!its.year && now - at > Date.parse(`${of(year + 1)}T00:00Z`) - now) return undefined
  return of(year)
}
/** With only the day, its "tomorrow" is certain as well. */
const middayOf = (day: string, { now, zone }: Here) =>
  Math.min(now, momentThere(`${day}T12:00`, zone)?.getTime() ?? now)
/** Nothing, when it's no time, or one that's still to come: nobody has written in there yet. */
export function stampIn(words: string, { now, zone }: Here, day?: string): Stamp | undefined {
  if (words.length > LONGEST_STAMP) return undefined
  const said = words
      .toLowerCase()
      .replace(/\([^)]*\)/g, ' ')
      .replace(/^(?:sent|received|date|posted|published|updated)\b:?/, ' ')
      .replace(/[·•|–—]|\bat\b|\bedited\b|,(?= \d{1,2}:)/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[ ,]+|[ ,]+$/g, ''),
    today = dayThere(new Date(now), zone)
  if (said === 'just now' || said === 'now') return { at: now }
  const ago = AGO.exec(said)?.groups
  if (ago) {
    const count = Number(ago.count) || 1,
      each = ago.unit!.startsWith('m') ? MINUTE_MS : ago.unit!.startsWith('h') ? 60 * MINUTE_MS : DAY_MS
    return { at: now - count * each }
  }
  const clock = CLOCK.exec(said),
    rest = (clock ? said.slice(0, clock.index) : said).replace(/[ ,]+$/, ''),
    its = rest ? dayIn(rest, today) : undefined
  if (rest && !its) return undefined
  if (!clock) return its && its <= today ? { day: its } : undefined
  const { hour, minute = '00', half, only } = clock.groups!,
    noon = half ?? only,
    at =
      momentThere(
        `${its ?? day ?? today}T${String(noon ? (Number(hour) % 12) + (noon === 'p' ? 12 : 0) : hour).padStart(2, '0')}:${minute}`,
        zone,
      )?.getTime() ?? Number.NaN
  return at <= now ? { at } : undefined
}

/* ---------- who wrote it ---------- */

const A_NAME = /^\p{Lu}[\p{L}'’.-]*(?: (?:\p{Lu}[\p{L}'’.-]*|de|da|van|von|bin|al|el)){0,3}$/u,
  /** What apps write in the same place. */
  NOT_A_NAME =
    /^(?:inbox|reply|reply all|forward|sent|drafts?|new|today|yesterday|edited|home|menu|search|more|share|print|unread|pinned|online|active|typing|you|to|from|cc|re|fwd?|all|messages?|chats?|threads?|add reaction|external|important|starred)$/i,
  ADDRESS = /\s*<[^\s@<>]+@[^\s<>]+>$/,
  /** That far over the time the name can stand, with an address or a small picture in between. */ UP = 4
function nameIn(words: string): string | undefined {
  const name = words.replace(ADDRESS, '').trim()
  const isDay = new RegExp(`^(?:${[...WEEKDAYS, ...MONTHS].join('|')})[a-z]*$`, 'i').test(name)
  return A_NAME.test(name) && !isDay && !NOT_A_NAME.test(name) ? name : undefined
}
/** "Daniel — Today at 4:02 PM", all in one. */
const MOST_IN_ONE = 90
function nameAndTime(words: string, here: Here, day: string | undefined): (Stamp & { by: string }) | undefined {
  if (words.length > MOST_IN_ONE) return undefined
  for (const [between, at] of [...words.matchAll(/[\s,·•—–-]+/g)].map((one) => [one[0], one.index] as const)) {
    const by = nameIn(words.slice(0, at)),
      its = by && stampIn(words.slice(at + between.length), here, day)
    if (by && its) return { by, ...its }
  }
  return undefined
}

/** A link that stands alone is the way to something else. In the middle of a sentence it's part of that. */
const isText = ({ is }: Piece) => is === undefined || is === 'selected'
const isBlank = (words: string) => !/[\p{L}\p{N}]/u.test(words)

/** In the order they stand there. An article, or a page without a time, is one message of nobody.
 * Some chats write the time under the words. Each is then taken for the one before it, and the line with the day keeps that right. */
export function messagesIn(pieces: readonly Piece[], here: Here): Message[] {
  const all: Message[] = []
  const headings: Heading[] = []
  let now: Message = { parts: [] },
    day: string | undefined
  const begin = (next: Message) => {
    if (now.parts.length) all.push(now)
    now = next
  }
  for (const [i, one] of pieces.entries()) {
    const words = one.words.trim()
    if (isBlank(words) || one.is?.includes('box')) continue
    const whole = stampIn(words, here, day),
      both = whole ? undefined : nameAndTime(words, here, day),
      stamp = whole ?? both
    if (stamp?.day) {
      begin({ parts: [], at: middayOf(stamp.day, here), about: headings.at(-1) })
      day = stamp.day
      continue
    }
    if (stamp) {
      const name = both ? { by: both.by, from: i } : nameOver(pieces, i)
      // His name was taken for the end of what somebody wrote before, or for what it's about.
      now.parts = now.parts.filter(({ piece }) => piece < name.from)
      if (headings.length && headings.at(-1)!.piece >= name.from) headings.pop()
      begin({ parts: [], at: stamp.at, by: name.by, about: headings.at(-1) })
      continue
    }
    if (one.is === 'heading') {
      headings.push({ piece: i, words })
      if (!now.parts.length) now.about = headings.at(-1)
      continue
    }
    if (isText(one)) now.parts.push({ piece: i, words, isSeen: one.at !== undefined })
  }
  begin({ parts: [] })
  return all
}
function nameOver(pieces: readonly Piece[], at: number): { by?: string | undefined; from: number } {
  for (let i = at - 1; i >= Math.max(0, at - UP); i--) {
    const by = nameIn(pieces[i]!.words.trim())
    if (by) return { by, from: i }
  }
  return { from: at }
}
