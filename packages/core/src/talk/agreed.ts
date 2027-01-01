// "What did we agree?" The brain reads a talk and says which sentences each thing stands on. Whether it really stands there is looked up here, by our own code.
import { z } from 'zod'
import { numbersMadeUp, numberWordsMadeUp } from '../signing/same-numbers.ts'
import { hasNot, namesChanged, factsChanged, turnedInShort } from '../signing/same-words.ts'
import { KEPT, nameIn, saidOf, YOU, type Agreed, type KeptTalk } from '../kept/talk.ts'

/** As much as somebody says in four hours. */
export const MOST_READ = 200_000
/** An hour of talking is read in half of this. */
export const AGREED_WITHIN_MS = 45_000

const Who = z.int().min(0),
  Said = z.string().trim().min(1).max(KEPT.mostSaid)
/** `isCut`: it began earlier than this. */
export const ToAgree = z.strictObject({
  people: z
    .array(z.strictObject({ id: Who, name: z.string().trim().min(1).max(KEPT.mostName) }))
    .min(1)
    .max(KEPT.mostPeople + 1),
  // Looked at here too, and not only on the page: it's paid by the letter.
  lines: z
    .array(z.strictObject({ who: Who.optional(), words: Said, unsure: z.literal(true).optional() }))
    .min(1)
    .max(KEPT.mostLines)
    .refine((lines) => lines.reduce((all, { words }) => all + words.length, 0) <= MOST_READ),
})
export type ToAgree = z.infer<typeof ToAgree>
/** `from`: the numbers of the sentences, counted from one. */
export type Found = { words: string; told?: string; from: number[]; unsure?: true }
export type WhatWasAgreed = {
  short: string
  agreed: Found[]
  promised: (Found & { who?: number })[]
  /** Something in it tried to give Kakite an order. */ tried?: string
}

/** What of a talk goes to the brain. `skipped`: so many sentences from the beginning were too many. */
export function toAgree(talk: KeptTalk, me: string): { asked: ToAgree; skipped: number } {
  let room = MOST_READ,
    from = talk.lines.length
  while (from > 0 && room >= saidOf(talk.lines[from - 1]!).length) {
    from -= 1
    room -= saidOf(talk.lines[from]!).length
  }
  return {
    skipped: from,
    asked: {
      people: [{ id: YOU, name: me }, ...talk.people.map(({ id }) => ({ id, name: nameIn(talk, id) }))],
      lines: talk.lines.slice(from).map((one) => ({
        ...(one.who !== undefined && { who: one.who }),
        words: saidOf(one),
        ...((one.unsure?.length || one.lost || one.cut) && { unsure: true as const }),
      })),
    },
  }
}
/** Back to the talk's own sentences, so a press can show the place. */
export function agreedIn(talk: KeptTalk, skipped: number, { short, agreed, promised }: WhatWasAgreed): Agreed {
  const its = ({ words, told, from, unsure }: Found) => ({
    words: words.slice(0, KEPT.mostInOne),
    ...(told && told !== words && { told: told.slice(0, KEPT.mostInOne) }),
    from: from.flatMap((n) => talk.lines[skipped + n - 1]?.id ?? []).slice(0, KEPT.mostFrom),
    ...(unsure && { unsure }),
  })
  return {
    at: new Date().toISOString(),
    short: short.slice(0, KEPT.mostShort),
    agreed: agreed
      .map(its)
      .filter(({ from }) => from.length > 0)
      .slice(0, KEPT.mostAgreed),
    promised: promised
      .map((one) => ({ ...its(one), ...(one.who !== undefined && { who: one.who }) }))
      .filter(({ from }) => from.length > 0)
      .slice(0, KEPT.mostAgreed),
    ...(skipped > 0 && { isCut: true as const }),
  }
}

/** The talk the way the brain reads it, one line each so nobody writes one for somebody else, and the way a found thing is looked up in it. */
export const nameOfIn = ({ people }: ToAgree, who: number | undefined) =>
  people.find(({ id }) => id === who)?.name ?? 'Someone'
export const numbered = (its: ToAgree) =>
  its.lines
    .map(
      (one, i) =>
        `${i + 1}. ${nameOfIn(its, one.who)}${one.unsure ? ' (?)' : ''}: ${one.words.replaceAll(/\s+/g, ' ')}`,
    )
    .join('\n')

/** What such a sentence may begin with, when it isn't somebody's name. */
const BEGINS = new Set(
  'a an the you your i we they he she it there this that these those everyone everybody everything nobody noone someone somebody both all each no not if when from on at in by before after for to of with then next until please ask let'.split(
    ' ',
  ),
)
const NO_WORD = /[^\p{L}\p{N}]+/u,
  wordsOf = (text: string) => text.toLocaleLowerCase().split(NO_WORD).filter(Boolean)
/** A question is no promise. What was heard often has no question mark. */
const isAsked = (words: string) =>
  /[?？]\s*$/.test(words) ||
  /^(?:(?:and|so|but|okay|ok|hey|please|maybe|well|\p{Lu}[\p{L}’']*,)[, ]+)*(?:can|could|would|will|won[’']?t|do|did|does|are|is|shall|should|have|has|may) (?:you|we|i|he|she|they|somebody|someone|anybody|anyone)\b/iu.test(
    words.trim(),
  )
/** What's in this one that isn't in the sentences it stands on. Nothing: it's right, as far as code can see. */
export function wrongIn(its: ToAgree, { words, from }: Pick<Found, 'words' | 'from'>, who?: number): string[] {
  const lines = from.flatMap((n) => its.lines[n - 1] ?? [])
  if (!lines.length) return ['it stands on no sentence']
  const there = lines.map((one) => `${nameOfIn(its, one.who)} said: ${one.words}`).join('\n'),
    said = lines.map((one) => one.words).join('\n')
  const names = namesChanged(`${there}\n${its.people.map(({ name }) => `with ${name}`).join('\n')}`, words).added,
    days = factsChanged(said, words).added.filter((fact) => fact !== 'not' && !/^\d/.test(fact)),
    numbers = numbersMadeUp(said, words)
  // Somebody's name is known, but it has to be somebody who talks here, or who's talked about here.
  const strangers = its.people
    .filter(
      ({ id, name }) =>
        id !== YOU && !lines.some((one) => one.who === id) && mentions(words, name) && !mentions(said, name),
    )
    .map(({ name }) => name)
  // The first word has a capital anyway. When these sentences don't say it, and the whole talk never does without a capital, it's most likely a name.
  const [first = ''] = wordsOf(words),
    sayIt = (text: string) =>
      text.split(NO_WORD).filter((word) => word.toLocaleLowerCase().startsWith(first.slice(0, 5)))
  const isMadeUp =
    !BEGINS.has(first) &&
    !its.people.some(({ name }) => wordsOf(name).includes(first)) &&
    !sayIt(said).length &&
    !its.lines.some((one) => sayIt(one.words).some((word) => /^\p{Ll}/u.test(word)))
  // Whose it is counts by what they said themselves. "Can you pay?" from somebody else doesn't turn their no into a yes.
  const by = who ?? (first === 'you' ? YOU : its.people.find(({ name }) => wordsOf(name)[0] === first)?.id),
    own = lines.filter((one) => one.who === by).map((one) => one.words)
  const isTurned =
    Boolean(turnedInShort(said, words)) ||
    (by !== undefined && own.length > 0 && Boolean(turnedInShort(own.join('\n'), words))) ||
    (hasNot(words) && !hasNot(said))
  return [
    ...[
      ...new Set([
        ...names,
        ...strangers,
        ...days,
        ...numbers,
        ...numberWordsMadeUp(said, words),
        ...(isMadeUp ? [first] : []),
      ]),
    ].map((one) => `"${one}" isn’t in those sentences`),
    ...(isTurned ? ['those sentences say the opposite'] : []),
    ...(who === undefined
      ? []
      : !own.length
        ? [`${nameOfIn(its, who)} says none of those sentences`]
        : own.every(isAsked)
          ? [`${nameOfIn(its, who)} only asks there`]
          : []),
  ]
}
const mentions = (words: string, name: string) => wordsOf(words).includes(wordsOf(name)[0] ?? name)
/** Somebody mumbled, or two of them heard it differently. */
export const isShaky = (its: ToAgree, { from }: Pick<Found, 'from'>) => from.some((n) => its.lines[n - 1]?.unsure)
