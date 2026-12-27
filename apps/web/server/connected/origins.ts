// Where a value came from: what they signed, their screen, their memory, or something we looked at in an app.
// Worked out here from what the brain was given. It's never asked.
import type { Origin, Role } from '@app/core/connected/act'
import { onTheirWall } from '@app/core/connected/moment'
import { daysAndNumbersIn, factsIn, isNotWord } from '@app/core/signing/compare'
import { cleaned, isInside } from './values.ts'

export type Sources = {
  signed: string
  screen?: string
  memory?: string
  /** What came back from looking, as it came. */
  looks: readonly unknown[]
  /** The app each of those is from, in the same order. What they were told a moment ago is from no app any more. */
  from?: readonly (string | undefined)[]
  /** What they pressed when it had to ask. It wrote those words, so an address in them proves nothing. */
  picked?: string
  /** Their own clock, such as 2026-12-26T15:40, and where it hangs: Africa/Lagos. */
  now: string
  zone: string
}
export type From = { origin: Origin; pieces: string[]; /** The apps it stood in. */ apps?: string[] }

/** The later one says more about whether to look twice. */
const DOUBT: readonly Origin[] = ['signed', 'typed', 'screen', 'memory', 'app', 'nowhere']
const worst = (origins: readonly Origin[]) => origins.reduce<Origin>((most, one) => (DOUBT.indexOf(one) > DOUBT.indexOf(most) ? one : most), 'signed')

const bare = (text: string) => (cleaned(text) as string).toLowerCase().replaceAll(/\s+/g, ' ').trim()
const asWords = (text: string) => ` ${bare(text).replaceAll(/[^\p{L}\p{N}@.+-]+/gu, ' ').trim()} `
const holds = (where: string, what: string) => what.trim() !== '' && asWords(where).includes(asWords(what))
const asSaid = (looks: readonly unknown[]) => bare(JSON.stringify(looks))

/** An address, a code or a name: it's there letter for letter, or it isn't. */
function exactly(text: string, { signed, screen = '', memory = '', looks }: Sources): Origin {
  if (holds(signed, text)) return 'signed'
  if (holds(screen, text)) return 'screen'
  if (holds(memory, text)) return 'memory'
  return text.trim() !== '' && asSaid(looks).includes(bare(JSON.stringify(text).slice(1, -1))) ? 'app' : 'nowhere'
}

/** Words that run on like this were taken over, not said again by chance. */
const RUN = 5
const wordsOf = (text: string): readonly string[] => bare(text).match(/[\p{L}\p{N}'’]+/gu) ?? []
const showsRun = (text: string, run: readonly string[]) => text.match(new RegExp(run.map(RegExp.escape).join(String.raw`[^\p{L}\p{N}]+`), 'iu'))?.[0]

/** The longest pieces of a text that stand in one of the others, word for word. */
function takenOver(text: string, from: string) {
  const words = wordsOf(text)
  const there = ` ${wordsOf(from).join(' ')} `
  const isThere = (run: readonly string[]) => there.includes(` ${run.join(' ')} `)
  const runs: string[] = []
  for (let start = 0; start + RUN <= words.length; start++) {
    let end = start + RUN
    if (!isThere(words.slice(start, end))) continue
    while (end < words.length && isThere(words.slice(start, end + 1))) end++
    runs.push(showsRun(text, words.slice(start, end)) ?? words.slice(start, end).join(' '))
    start = end - 1
  }
  return runs
}

/** Their own words are said another way, and that's fine. A day, a number, a name or a "not" that nobody signed isn't. */
function inWords(text: string, sources: Sources): From {
  if (holds(sources.signed, text)) return { origin: 'signed', pieces: [] }
  if (sources.picked && holds(sources.picked, text)) return { origin: 'typed', pieces: [] }
  const said = daysAndNumbersIn(sources.signed)
  const hasNot = factsIn(sources.signed).some(isNotWord)
  const inAddresses = [...sources.signed.matchAll(/([\w.+-]+)@/g)].join(' ').replaceAll(/[@._+-]+/g, ' ')
  const isSigned = (fact: string) => {
    if (isNotWord(fact)) return hasNot
    const hard = [...daysAndNumbersIn(fact)]
    // Whoever gives the address dana@… has given the name too.
    return holds(`${sources.signed} ${inAddresses}`, fact.replace(/['’]s$/, '')) || (hard.length > 0 && hard.every((one) => said.has(one)))
  }
  const facts = factsIn(text).filter((fact) => !isSigned(fact)).map((piece) => ({ piece, origin: isNotWord(piece) ? ('nowhere' as const) : exactly(piece.replace(/['’]s$/, ''), sources) })).map((one) => (one.origin === 'nowhere' && sources.picked && holds(sources.picked, one.piece) ? { ...one, origin: 'typed' as const } : one))
  const runs = sources.looks.length === 0 ? [] : takenOver(text, sources.looks.map(inAllText).join('\n')).filter((run) => !holds(sources.signed, run)).map((piece) => ({ piece, origin: 'app' as const }))
  const all = [...runs, ...facts.filter(({ piece }) => !runs.some((run) => run.piece.includes(piece)))]
  return { origin: worst(all.map(({ origin }) => origin)), pieces: [...new Set(all.map(({ piece }) => piece))] }
}

/** Everything that's written in something, without the names of its parts. */
export function inAllText(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(inAllText).join('\n')
  return isInside(value) ? Object.values(value).map(inAllText).join('\n') : ''
}

/** Every moment that stands somewhere in a text. */
export const MOMENTS = /\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?/g

const PARTS_OF_DAY: Record<string, readonly number[]> = { noon: [12], midnight: [0], morning: [9], afternoon: [14], evening: [19], tonight: [19] }
const HALVES: Record<string, number> = { half: 30, quarter: 15 }
const DAYS = 'monday tuesday wednesday thursday friday saturday sunday today tomorrow tonight'.split(' ')
const nameOfDay = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' })
const nameOfMonth = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' })
const dayAfter = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

/** Does this text say that hour? "at 3", "3:30", "half past three", "in the morning". */
function saysTime(text: string, time: string) {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  const numbers = daysAndNumbersIn(text)
  const words = wordsOf(text)
  if (minute === 0 && words.some((word) => PARTS_OF_DAY[word]?.includes(hour))) return true
  const isHour = numbers.has(String(hour)) || numbers.has(String(hour % 12 || 12))
  return isHour && (minute === 0 || numbers.has(String(minute)) || words.some((word) => HALVES[word] === minute || (word === 'quarter' && minute === 45)))
}
/** And that day? */
function saysDay(text: string, day: string, today: string) {
  const at = new Date(`${day}T00:00:00Z`)
  const words = wordsOf(text)
  if (text.includes(day) || words.includes(nameOfDay.format(at).toLowerCase())) return true
  if (day === today && (words.includes('today') || words.includes('tonight'))) return true
  if (day === dayAfter(today) && words.includes('tomorrow')) return true
  return daysAndNumbersIn(text).has(String(at.getUTCDate())) && words.includes(nameOfMonth.format(at).toLowerCase())
}

function when(text: string, { signed, picked = '', screen = '', memory = '', looks, now, zone }: Sources, was?: string): Origin {
  const { day, time } = onTheirWall(text, zone)
  // "Move it to five" says nothing about the day, and the day stays the same.
  const before = was === undefined ? undefined : onTheirWall(was, zone)
  const today = now.slice(0, 10)
  const inApps = (asSaid(looks).toUpperCase().match(MOMENTS) ?? []).map((moment) => onTheirWall(moment, zone))
  const from = (says: (where: string) => boolean, isInApp: boolean): Origin => (says(signed) ? 'signed' : says(picked) ? 'typed' : says(screen) ? 'screen' : says(memory) ? 'memory' : isInApp ? 'app' : 'nowhere')
  const ofTime = time && time !== before?.time ? from((where) => saysTime(where, time), inApps.some((one) => one.time === time && one.day === day)) : 'signed'
  const ofDay = day === before?.day ? 'signed' : from((where) => saysDay(where, day, today), inApps.some((one) => one.day === day))
  // "At four", and no day: the next time it's four.
  const isNext = ofDay === 'nowhere' && ofTime === 'signed' && time !== undefined && !wordsOf(signed).some((word) => DAYS.includes(word)) && (day === today || day === dayAfter(today))
  return worst([ofTime, isNext ? 'signed' : ofDay])
}

/** In which of their apps it stood, so the card can name them. */
function appsWith(role: Role, text: string, pieces: readonly string[], { looks, from = [], zone }: Sources) {
  const { day } = role === 'when' ? onTheirWall(text, zone) : { day: '' }
  const isIn = (look: unknown) =>
    role === 'when'
      ? (asSaid([look]).toUpperCase().match(MOMENTS) ?? []).some((moment) => onTheirWall(moment, zone).day === day)
      : (pieces.length > 0 ? pieces : [text]).some((piece) => wordsOf(inAllText(look)).join(' ').includes(wordsOf(piece).join(' ')))
  const names = looks.flatMap((look, i) => (from[i] && isIn(look) ? [from[i]] : []))
  return names.length > 0 ? [...new Set(names)] : undefined
}

/** `was`: what stands there now, when this takes its place. */
export function whereFrom(role: Role, text: string, sources: Sources, was?: string): From {
  const found: From =
    role === 'when' ? { origin: when(text, sources, was), pieces: [] } : role === 'goes' || role === 'code' ? { origin: exactly(text, sources), pieces: [] } : inWords(text, sources)
  return found.origin === 'app' ? { ...found, apps: appsWith(role, text, found.pieces, sources) } : found
}
