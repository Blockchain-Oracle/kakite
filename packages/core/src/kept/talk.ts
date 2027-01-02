// A talk whose words somebody kept: who said what, and what they agreed on. Nothing is kept without a yes, and nothing of somebody who said no.
import { z } from 'zod'
import { SOMEONE } from '../talk/numbers.ts'

/** Six hours of talking, without a break. */
export const KEPT = {
  mostLines: 6_000,
  /** Letters, in all of them together: half a day of talking. */ mostInAll: 600_000,
  mostSaid: 4_000,
  mostPeople: 60,
  mostUnsure: 20,
  mostName: 80,
  mostApp: 80,
  mostAgreed: 40,
  /** Letters of what was agreed, for one of them. */ mostInOne: 400,
  mostShort: 1_200,
  /** One of them stands on so many sentences. */ mostFrom: 12,
}
/** The number of whoever signs, in every talk. */
export const YOU = 0

const Name = z.string().trim().min(1).max(KEPT.mostName),
  Said = z.string().max(KEPT.mostSaid),
  LineId = z.string().min(1).max(120)
export const KeptPerson = z.strictObject({ id: z.int().min(1), name: Name.optional() })
export const KeptLine = z.strictObject({
  id: LineId,
  at: z.int().min(0),
  /** Nothing: nobody could tell who it was. */
  who: z.int().min(0).optional(),
  words: Said,
  /** They spoke another language. */
  english: Said.optional(),
  /** What they heard, when that wasn't your English. */
  theirs: Said.optional(),
  how: z.enum(['shouting', 'crying', 'laughing', 'joking', 'angry']).optional(),
  /** Words that were hard to hear. */
  unsure: z.array(z.string().max(KEPT.mostName)).max(KEPT.mostUnsure).optional(),
  /** What may have got lost on its way from one language to the other. */
  lost: z.enum(['not', 'number']).optional(),
  /** It was stopped in the middle, and this is what they heard of it. */
  cut: z.literal(true).optional(),
})
/** The words that count: in English, and of one that was stopped only what they heard, in whatever language that was. */
export const saidOf = ({
  words,
  english,
  theirs,
  cut,
}: Pick<z.infer<typeof KeptLine>, 'words' | 'english' | 'theirs' | 'cut'>) =>
  cut && theirs ? theirs : (english ?? words)
export const lettersIn = ({ words, english, theirs }: Pick<z.infer<typeof KeptLine>, 'words' | 'english' | 'theirs'>) =>
  words.length + (english?.length ?? 0) + (theirs?.length ?? 0)
/** `from`: the sentences it stands on. `unsure`: something in it doesn't stand there, so they look at it once more. */
const One = {
  words: z.string().min(1).max(KEPT.mostInOne),
  /** The same for somebody else to read, with your name in it where this says "you". */ told: z
    .string()
    .max(KEPT.mostInOne)
    .optional(),
  from: z.array(LineId).min(1).max(KEPT.mostFrom),
  unsure: z.literal(true).optional(),
}
export const Agreed = z.strictObject({
  at: z.iso.datetime(),
  short: z.string().max(KEPT.mostShort),
  agreed: z.array(z.strictObject(One)).max(KEPT.mostAgreed),
  promised: z.array(z.strictObject({ ...One, who: z.int().min(0).optional() })).max(KEPT.mostAgreed),
  /** It was so long that only the end of it was read. */
  isCut: z.literal(true).optional(),
})
export const KeptTalk = z.strictObject({
  /** The way they named it. Without it, it's called after who was there. */
  name: Name.optional(),
  where: z.enum(['here', 'link', 'call']),
  app: z.string().max(KEPT.mostApp).optional(),
  ended: z.iso.datetime(),
  people: z.array(KeptPerson).max(KEPT.mostPeople),
  lines: z
    .array(KeptLine)
    .max(KEPT.mostLines)
    .refine((lines) => lines.reduce((all, one) => all + lettersIn(one), 0) <= KEPT.mostInAll),
  agreed: Agreed.optional(),
  /** It was so long that it begins later. */
  isCut: z.literal(true).optional(),
})
export type KeptPerson = z.infer<typeof KeptPerson>
export type KeptLine = z.infer<typeof KeptLine>
export type Agreed = z.infer<typeof Agreed>
export type Promised = Agreed['promised'][number]
export type KeptTalk = z.infer<typeof KeptTalk>

/** Whose sentence it is, in words. */
export function nameIn({ people }: Pick<KeptTalk, 'people'>, who: number | undefined, me = 'You') {
  if (who === YOU) return me
  const one = people.find(({ id }) => id === who)
  return one ? (one.name ?? (people.length > 1 ? `Person ${one.id}` : 'They')) : SOMEONE
}
/** All of it as a text: to be found, copied or sent. */
export const wordsIn = (talk: KeptTalk, me: string, lines: readonly KeptLine[] = talk.lines) =>
  lines
    .map(
      ({ who, words, english, theirs, cut }) =>
        `${nameIn(talk, who, me)}: ${cut && theirs ? theirs : words}${cut && theirs ? '' : english ? ` (${english})` : theirs ? ` (${theirs})` : ''}`,
    )
    .join('\n')

const MOST_IN_TITLE = 2
const inWords = (names: string[]) =>
  names.length > MOST_IN_TITLE + 1
    ? `${names.slice(0, MOST_IN_TITLE).join(', ')} and ${names.length - MOST_IN_TITLE} more`
    : names.length > 1
      ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
      : names[0]
/** "Talk with Ade and Zoe", or how they named it. */
export function titleIn({ name, where, app, people }: KeptTalk) {
  if (name) return name
  const others = inWords(people.flatMap((one) => one.name ?? [])),
    what = where === 'call' ? 'Call' : 'Talk'
  return others ? `${what} with ${others}` : where === 'call' ? `Call${app ? ` in ${app}` : ''}` : 'A talk'
}
const A_MINUTE = 60_000,
  AN_HOUR = 60
/** "Two sentences" took no time worth telling. */
export function longIn({ lines, ended }: KeptTalk) {
  const minutes = Math.round((Date.parse(ended) - (lines[0]?.at ?? Date.parse(ended))) / A_MINUTE)
  if (minutes < 1) return undefined
  const hours = Math.floor(minutes / AN_HOUR),
    rest = minutes % AN_HOUR
  return hours ? `${hours} h${rest ? ` ${rest} min` : ''}` : `${minutes} min`
}

/** What it's known by before anybody asked what was agreed: the first thing the others said, or you. */
export const beganWith = ({ lines }: KeptTalk) => {
  const one = lines.find(({ who }) => who !== YOU) ?? lines[0]
  return one?.cut ? saidOf(one) : one?.words
}

const asWord = (name: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${name.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)}(?![\\p{L}\\p{N}])`, 'gu')
const inEach = (its: Agreed | undefined, to: (one: Agreed['agreed'][number]) => Agreed['agreed'][number]) =>
  its && { ...its, agreed: its.agreed.map(to), promised: its.promised.map((one) => ({ ...one, ...to(one) })) }
/** Put right once, a name is right in the whole talk. The name of somebody else who's there already makes one of the two. */
export function namedIn(talk: KeptTalk, id: number, to: string): KeptTalk {
  const name = to.trim().slice(0, KEPT.mostName),
    was = talk.people.find((one) => one.id === id)
  if (!name || !was) return talk
  const same = talk.people.find((one) => one.id !== id && one.name?.toLocaleLowerCase() === name.toLocaleLowerCase()),
    now = same?.id ?? id,
    old = nameIn(talk, id)
  const put = (words: string, most: number) =>
    old === 'They' ? words : words.replaceAll(asWord(old), () => name).slice(0, most)
  const agreed = inEach(talk.agreed, (one) => ({
    ...one,
    words: put(one.words, KEPT.mostInOne),
    ...(one.told && { told: put(one.told, KEPT.mostInOne) }),
  }))
  return {
    ...talk,
    people: same
      ? talk.people.filter((one) => one.id !== id)
      : talk.people.map((one) => (one.id === id ? { ...one, name } : one)),
    lines: talk.lines.map((one) => (one.who === id ? { ...one, who: now } : one)),
    ...(agreed && {
      agreed: {
        ...agreed,
        short: put(agreed.short, KEPT.mostShort),
        promised: agreed.promised.map((one) => (one.who === id ? { ...one, who: now } : one)),
      },
    }),
  }
}
/** One sentence was somebody else's. Whatever was made from the talk before that may name the wrong one, so it's asked again. */
export const saidIn = ({ agreed: _, ...talk }: KeptTalk, line: string, who: number): KeptTalk => ({
  ...talk,
  lines: talk.lines.map((one) => (one.id === line ? { ...one, who } : one)),
})
/** Nobody has put anything right in it meanwhile: the same sentences by the same people. */
export function isSameTalk(a: KeptTalk, b: KeptTalk) {
  const names = (talk: KeptTalk) => talk.people.map(({ id, name }) => `${id} ${name}`).join('\n')
  return (
    a.lines.length === b.lines.length &&
    a.lines.every(({ id, who }, i) => b.lines[i]!.id === id && b.lines[i]!.who === who) &&
    names(a) === names(b)
  )
}
/** What was said after this one was put into the Library. What they put right in it stays. */
export function withMore(talk: KeptTalk, newer: KeptTalk): KeptTalk {
  const known = new Set(talk.lines.map(({ id }) => id)),
    more = newer.lines.filter(({ id }) => !known.has(id))
  if (!more.length) return talk
  const { agreed: _, ...rest } = talk
  return {
    ...rest,
    ended: newer.ended,
    people: [...talk.people, ...newer.people.filter(({ id }) => !talk.people.some((one) => one.id === id))],
    lines: [...talk.lines, ...more],
  }
}
/** Nothing of this one stays: not what they said, not their name, and nothing that was only made from it. */
export function without(talk: KeptTalk, id: number): KeptTalk {
  const gone = new Set(talk.lines.filter(({ who }) => who === id).map((one) => one.id)),
    { agreed: _, name, ...rest } = talk,
    isInName = Boolean(name && asWord(nameIn(talk, id)).test(name))
  // The short of it was told from all of them, and nobody can say which half of a sentence came from whom.
  return {
    ...rest,
    ...(name && !isInName && { name }),
    people: talk.people.filter((one) => one.id !== id),
    lines: talk.lines.filter((one) => !gone.has(one.id)),
  }
}

/** What came out of it, for somebody else: in sentences with names, or the way it was said where those are missing. */
export function agreedForOthers(talk: KeptTalk, me: string) {
  const { agreed } = talk
  if (!agreed) return ''
  const all = [...agreed.agreed, ...agreed.promised].map((one) => {
    const its = talk.lines.filter(({ id }) => one.from.includes(id))
    return one.told && !one.unsure
      ? `- ${one.told}`
      : its.map((line) => `- ${nameIn(talk, line.who, me)}: “${saidOf(line)}”`).join('\n')
  })
  return all.filter((words, i) => words && all.indexOf(words) === i).join('\n')
}
/** What's signed to you: the short of it, and then each thing by itself. What it isn't sure of is never signed as if it were: it says so, and then the way it was said. */
export function agreedToSign(talk: KeptTalk) {
  const { agreed } = talk
  if (!agreed) return ''
  const one = ({ words, unsure, from }: Agreed['agreed'][number]) => {
    const line = unsure && talk.lines.find(({ id }) => from.includes(id))
    return !unsure
      ? words
      : !line
        ? ''
        : `I’m not sure about this one. ${nameIn(talk, line.who)} ${/* Nobody can sign the half of it that they heard in another language. */ line.cut && line.theirs ? 'said only a part of it.' : `said: ${saidOf(line)}`}`
  }
  return [agreed.short, ...agreed.agreed.map(one), ...agreed.promised.map(one)].filter(Boolean).join('\n')
}
export const NOTHING_AGREED = 'Nobody agreed on anything in this one.'
/** What they ask for when they press “On my list”. */
export const PUT_THESE = 'Put these on my to-do list'
const sure = (all: Agreed['agreed'] = []) => all.filter(({ unsure }) => !unsure).map(({ words }) => words)
/** What's theirs to do: their own promises. When they made none, what everybody agreed. Never somebody else's, and nothing it isn't sure of. */
export function toDoIn({ agreed }: Pick<KeptTalk, 'agreed'>): string[] {
  const mine = sure(agreed?.promised.filter(({ who }) => who === YOU))
  return mine.length ? mine : sure(agreed?.agreed)
}
