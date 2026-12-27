// What comes to mind: the few kept lines that matter for one sentence. All of it on the device, in a few thousandths of a second.
import MiniSearch from 'minisearch'
import { MOST_LINES_SENT, MOST_PEOPLE } from '../constants/memory.ts'
import type { Front } from '../front/contract.ts'
import type { Line, LineKind } from './contract.ts'
import { type Days, dayAfter, daysIn, isWithin } from './days.ts'

const IGNORED = new Set(
  'a an the is are was were be been am i you he she it we they me him her us them my your his its our their to of in on at for and or but so that this will would can could should do does did done have has had with from by as if there here what when where who whose which why how say says said tell told ask asked remember know about any please'.split(' '),
)
/** "Meeting" finds "meet", and "moved" finds "move". */
const stem = (word: string) => word.replace(/(?<=\p{L}{3})(?:ings?|e[dsr]|s|e|y)$/u, '')
const plain = (word: string) => word.toLowerCase().normalize('NFD').replaceAll(/\p{M}/gu, '')
const asTerm = (word: string) => (IGNORED.has(plain(word)) ? null : stem(plain(word)))

/** Everything kept, ready to be searched. */
export type Memory = { lines: readonly Line[]; byId: ReadonlyMap<string, Line>; index: MiniSearch<Line> }

/** What was heard in a call, word for word. What was put in a few words from it has a name of its own. */
export const SPOKEN = 'call:'

export function memoryOf(lines: readonly Line[]): Memory {
  const index = new MiniSearch<Line>({
    fields: ['text', 'names'],
    extractField: (line, field) => (field === 'names' ? line.who.join(' ') : field === 'id' ? line.id : line.text),
    processTerm: asTerm,
    searchOptions: { boost: { names: 2 }, prefix: (term) => term.length > 3, fuzzy: (term) => (term.length > 4 ? 0.2 : false), processTerm: asTerm },
  })
  index.addAll(lines)
  return { lines, byId: new Map(lines.map((line) => [line.id, line])), index }
}

const DAY_MS = 86_400_000
const WEIGHT: Record<LineKind, number> = { moment: 1, person: 1.4, promise: 1.3, date: 1.3, fact: 1.4, manner: 0.6 }
const newest = (a: Line, b: Line) => b.at - a.at

type Hit = { line: Line; terms: string[] }
/** By its words, spelling forgiven. What's newer and what's meant to last comes first. */
function byWords({ index, byId }: Memory, text: string, now: number): Hit[] {
  const freshness = (at: number) => 1 + 1 / (1 + Math.max(0, now - at) / (30 * DAY_MS))
  return index
    .search(text, {
      boostDocument: (id) => {
        const line = byId.get(String(id))
        return line ? WEIGHT[line.kind] * freshness(line.at) * (line.done ? 0.5 : 1) : 0
      },
    })
    .flatMap(({ id, queryTerms }) => {
      const line = byId.get(String(id))
      return line ? [{ line, terms: queryTerms }] : []
    })
}

const wordsIn = (text: string) => new Set(text.match(/[\p{L}\p{N}]+/gu) ?? [])
/** "Sam" is there for "Sam Okafor". A name is only a name with its capital: "will" isn't Will. */
const isNamed = (name: string, words: ReadonlySet<string>) => [...wordsIn(name)].some((part, i) => i === 0 && part.length > 1 && /^\p{Lu}/u.test(part) && words.has(part))

/** Everyone it knows of, as they were written. */
const people = ({ lines }: Memory) => [...new Set(lines.flatMap(({ who }) => who))]
/** A window full of mail names everybody. Whoever is spoken of, or stands in the title or the newest words, is who it's about. */
const NEWEST_LETTERS = 1_200
const newestOf = ({ text }: Front) => text.slice(-NEWEST_LETTERS)
/** The ones it knows who are named there, whoever comes first first. */
export function peopleIn(memory: Memory, texts: readonly string[]) {
  const all = people(memory)
  const found = texts.flatMap((text) => {
    const words = wordsIn(text)
    return all.filter((name) => isNamed(name, words))
  })
  return [...new Set(found)].slice(0, MOST_PEOPLE)
}

const isAbout = (name: string) => {
  const first = name.split(/\s+/)[0] ?? name
  return ({ who, text }: Line) => who.some((other) => other === name || other.split(/\s+/)[0] === first) || wordsIn(text).has(first)
}
const isOpen = (line: Line) => line.kind === 'promise' && line.done === undefined

/** Who somebody is, how they're written to, what's open between you, and the last things that happened. */
function aboutPerson({ lines }: Memory, name: string, moments: number) {
  const theirs = lines.filter(isAbout(name)).toSorted(newest)
  const some = (is: (line: Line) => boolean, most: number) => theirs.filter(is).slice(0, most)
  return [
    ...some(({ kind }) => kind === 'person', 2),
    ...some(({ kind }) => kind === 'manner', 1),
    ...some(isOpen, 3),
    ...some(({ kind }) => kind === 'date' || kind === 'fact', 3),
    ...some(({ kind }) => kind === 'moment', moments),
  ]
}

/** Things that happen on that day, and things that were said on it. */
const onDays = ({ lines }: Memory, days: readonly Days[]) =>
  days.length === 0 ? [] : lines.filter(({ day, at, kind }) => (day ? isWithin(day, days) : kind === 'moment' && isWithin(dayOf(at), days))).toSorted((a, b) => (a.day ? 0 : 1) - (b.day ? 0 : 1) || newest(a, b))

const two = (many: number) => String(many).padStart(2, '0')
/** The day it was here, not in Greenwich. */
export const dayOf = (at: number) => {
  const date = new Date(at)
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

const once = (lines: readonly Line[]) => [...new Map(lines.map((line) => [line.id, line])).values()]

const ASKS = /\?\s*$|^(?:what|when|where|who|whose|which|why|how|did|do|does|is|are|was|were|has|have|can you tell|tell me)\b/i
/** About themselves, or about something that was said. "Are you coming tonight?" is for a friend. */
const ABOUT_THEM = /\b(?:i|my|me|mine|we|our|say|says|said|tell|told|ask|asked|promise[ds]?)\b/i
const TO_REMEMBER = /^\W*(?:please )?(?:remember|don['’]t forget|forget)\b/i
export const isQuestion = (signed: string) => ASKS.test(signed)
/** Is this for the memory, or could it be? If it is, "I don't know" has to be a possible answer. */
export const asksMemory = (signed: string) => TO_REMEMBER.test(signed) || (ASKS.test(signed) && ABOUT_THEM.test(signed))

const STILL_TO_DO = /\b(?:promis\w*|owe[ds]?|still|have to|need to|to do|supposed to|forg[oe]t\w*)\b/i

/** Everything with these words in it, best first, spelling forgiven. */
export const findLines = (memory: Memory, words: string, now: number) => byWords(memory, words, now).map(({ line }) => line)

export type Question = {
  signed: string
  front?: Front
  now: number
  /** They're asking, or telling the computer something. Then anything that fits may come along. */
  isAsked: boolean
}

/** "My address": what they call their own, up to two words of it. */
const ownIn = (signed: string) => new Set([...signed.matchAll(/\bmy (\p{L}+)(?: (\p{L}+))?/giu)].flatMap(([, ...words]) => words.flatMap((word) => (word && asTerm(word)) || [])))

/** What a form calls something, and how a person may have said it. */
const ALSO_CALLED: readonly [RegExp, string][] = [
  [/address|street|city|post ?code|zip/i, 'address live street home'],
  [/phone|mobile|cell/i, 'phone mobile number'],
  [/e-?mail/i, 'email mail address'],
  [/birth|born/i, 'birth born birthday'],
  [/employer|company|job|occupation/i, 'work job company'],
]
/** "What did they ask me to do?" says nobody's name, and means whoever they talked to last. */
const ABOUT_A_CALL = /\b(?:call|meeting|they|them|we|conversation|talk(?:ed)?|discuss(?:ed)?)\b/i
/** What came of the last call: what was put in words from it, and nothing of a call before that. */
function fromLastCall({ lines }: Memory) {
  const all = lines.filter(({ isCall }) => isCall)
  const last = all.toSorted(newest)[0]?.from
  return all.filter(({ from, id }) => from === last && !id.startsWith(SPOKEN))
}

const MOST_FOR_FORM = 6
/** For a form: what they said about themselves that one of its boxes asks for. Nobody else's words. */
function forBoxes(memory: Memory, { boxes = [] }: Front, now: number) {
  const asked = boxes.map(({ label }) => [label, ...ALSO_CALLED.flatMap(([asks, words]) => (asks.test(label) ? [words] : []))].join(' ')).join(' ')
  return byWords(memory, asked, now)
    .filter(({ line }) => line.said === 'you' && line.kind !== 'moment' && line.kind !== 'promise' && /\byour?\b/i.test(line.text))
    .map(({ line }) => line)
    .slice(0, MOST_FOR_FORM)
}

export function bringToMind(memory: Memory, { signed, front, now, isAsked }: Question): Line[] {
  if (memory.lines.length === 0) return []
  const today = dayOf(now)
  const names = peopleIn(memory, [signed, ...(front ? [front.title ?? '', newestOf(front)] : [])])
  const hits = byWords(memory, signed, now)
  const own = ownIn(signed)
  // In a plain sentence one word in common is chance, unless it's "my address" and there's a line about "your address".
  const fitting = isAsked ? hits : hits.filter(({ line, terms }) => line.kind !== 'moment' && (terms.length > 1 || (/\byour\b/i.test(line.text) && terms.some((term) => own.has(term)))))
  const found = [
    ...(front?.boxes ? forBoxes(memory, front, now) : []),
    ...(isAsked && names.length === 0 && ABOUT_A_CALL.test(signed) ? fromLastCall(memory).slice(0, MOST_LINES_SENT / 2) : []),
    ...(isAsked && STILL_TO_DO.test(signed) ? memory.lines.filter(isOpen).toSorted((a, b) => (a.day ?? '9').localeCompare(b.day ?? '9')) : []),
    ...(isAsked ? onDays(memory, daysIn(signed, today)).slice(0, MOST_LINES_SENT / 2) : []),
    ...(isAsked ? fitting.slice(0, 5).map(({ line }) => line) : []),
    ...names.flatMap((name) => aboutPerson(memory, name, isAsked ? 4 : 2)),
    ...fitting.map(({ line }) => line),
  ]
  return once(found).slice(0, MOST_LINES_SENT)
}

/** The second look: with words the interpreter thought of, for what the first one didn't find. */
export function lookBack(memory: Memory, words: readonly string[], now: number, besides: readonly Line[]): Line[] {
  const had = new Set(besides.map(({ id }) => id))
  const names = peopleIn(memory, [words.join(' ')])
  const found = [...byWords(memory, words.join(' '), now).map(({ line }) => line), ...names.flatMap((name) => aboutPerson(memory, name, 6)), ...onDays(memory, daysIn(words.join(', '), dayOf(now)))]
  return once(found)
    .filter(({ id }) => !had.has(id))
    .slice(0, MOST_LINES_SENT)
}

/** A long page names many days. Then none of them is what it's about. */
const MOST_DAYS = 2
const isAtTheSameTime = (a: Line, b: Line) => a.day === b.day && a.time === b.time
/** The days a message is about that are still to come. Of "Friday", only the next one. */
export function daysAhead(front: Front, now: number): string[] {
  const today = dayOf(now)
  const named = daysIn(front.selected ?? newestOf(front), today).flatMap(({ from, to }) => (from === to && from >= today && from < dayAfter(today, 60) ? [from] : []))
  // In a talk it's the day somebody just named, however many came before it. A message with many days in it is a list.
  if (front.isTalk) return [...new Set(named.toReversed())].slice(0, MOST_DAYS)
  const days = [...new Set(named)]
  return days.length > MOST_DAYS ? [] : days
}

/**
 * What's worth knowing before they've answered: that they have something on that day, and what's still open between the two of them.
 * Found here, so it's there at once and nothing is sent for it.
 */
export function worthKnowing(memory: Memory | undefined, front: Front, now: number, /** What's in their calendar on those days. */ planned: readonly Line[] = []): Line[] {
  const { lines } = memory ?? { lines: [] }
  const ahead = daysAhead(front, now)
  const kept = lines.filter((line) => line.kind === 'date' && line.day !== undefined && ahead.includes(line.day) && !planned.some((other) => isAtTheSameTime(line, other)))
  const dates = [...planned, ...kept].toSorted((a, b) => (a.day ?? '').localeCompare(b.day ?? '') || (a.time ?? '').localeCompare(b.time ?? ''))
  const [name] = memory ? peopleIn(memory, [front.title ?? '', front.selected ?? newestOf(front)]) : []
  // What you owe comes before what you're owed.
  const promises = name ? lines.filter((line) => isOpen(line) && line.who.some((who) => isAbout(name)({ ...line, who: [who], text: '' }))).toSorted((a, b) => (a.by === 'you' ? 0 : 1) - (b.by === 'you' ? 0 : 1) || newest(a, b)) : []
  return once([...dates.slice(0, 2), ...promises.slice(0, 1)]).slice(0, 2)
}

/** Yours that are open and due by now, the oldest first. */
export const duePromises = (lines: readonly Line[], today: string) =>
  lines.filter((line) => isOpen(line) && line.by === 'you' && line.day !== undefined && line.day <= today).toSorted((a, b) => (a.day ?? '').localeCompare(b.day ?? ''))
