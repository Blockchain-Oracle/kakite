// Who's meant: "my dad" and "Dad" are one, and somebody can be called by a part of their name.
import { bareName } from '../kept/thing.ts'
import { type Person } from './keeping.ts'
import { capital } from './until.ts'

/** "Maya" of "Maya Okafor". */
export const firstName = (name: string) => name.trim().split(/\s+/)[0]!

export const KIN =
  'mum|mom|mommy|mummy|mama|mother|dad|daddy|papa|father|grandma|granny|nana|grandmother|grandpa|granddad|grandad|grandfather|aunt(?:ie|y)?|uncle|sister|brother|sis|bro|son|daughter|wife|husband|partner|girlfriend|boyfriend|fianc[eé]e?|cousin|niece|nephew|boss|manager|landlord|landlady|teacher|neighbou?r|roommate|flatmate|interpreter|doctor|dentist|lawyer|accountant|plumber|colleague|coach|babysitter|mother-in-law|father-in-law|best friend'
/** Called like that by themselves, and never with "your" in front: "Mum". */
const LIKE_A_NAME =
  /^(?:mum|mom|mommy|mummy|mama|dad|daddy|papa|grandma|granny|nana|grandpa|granddad|grandad|auntie|aunty)$/i
const IS_KIN = new RegExp(`^(?:my |our |your )?(?:(?:big|little|older|younger|new|old) )?(?:${KIN})$`, 'i')
/** "my dad" and "Dad" are one, and so are "my landlord" and "Your landlord". */
export const bareCalled = (called: string) => bareName(called).replace(/^(?:my|our|your) /, '')
export function calledAs(called: string) {
  const its = called.trim().replace(/^(?:my|our|your)\s+/i, ''),
    isOurs = its !== called.trim() && /^\p{Ll}/u.test(its)
  return LIKE_A_NAME.test(its)
    ? capital(its.toLowerCase())
    : isOurs || IS_KIN.test(its)
      ? `Your ${IS_KIN.test(its) ? its.toLowerCase() : its}`
      : capital(its)
}
/** In the middle of a sentence: "when your landlord writes", "Remind Sam?" */
export const calledInside = (called: string) => called.replace(/^(?:Your|The) /, (one) => one.toLowerCase())

/** What somebody is to them, and no name that could be spelled wrong. */
export const isKin = (words: string) => /^your /i.test(words) || IS_KIN.test(bareCalled(words))
/** "Tell my dad I'm late": the word for whoever it goes to, when nobody else said it. Only at the beginning, because "tell her that my dad is ill" is about him and not for him. */
const TO_KIN = new RegExp(
  String.raw`^(?:(?:please|can you|could you|kakite)[,\s]+)*(?:tell|ask|email|e-mail|text|message|write(?: to)?|send|invite|remind|thank|answer|reply to|call)\s+((?:(?:my|our)\s+)?(?:${KIN}))\b(?!['’]s?\b)`,
  'gimu',
)
export function kinAsked(said: string): string | undefined {
  const all = [...new Set([...said.matchAll(TO_KIN)].map(([, one = '']) => bareCalled(one)))]
  return all.length === 1 ? [...said.matchAll(TO_KIN)][0]![1] : undefined
}
const NOBODY =
  /^(?:he|him|his|she|her|hers|they|them|theirs?|it|you|me|myself|i|we|us|one|ones|who|whoever|every ?(?:body|one)|some ?(?:body|one)|any ?(?:body|one)|no ?(?:body|one)|all|both|others?|people|person|guys?|man|woman|sender|this|that|these|those)$/i
/** A word that's always for the same one: "Dad", "my boss", "Grandma". "The seller" and "him" are somebody else each time. */
export const isLasting = (word: string, said: string) =>
  !NOBODY.test(bareName(word)) &&
  !/^(?:the|an?|this|that|these|those|his|her|their)\s/i.test(word.trim()) &&
  !new RegExp(
    String.raw`\b(?:the|an?|this|that|these|those|his|her|their) ${bareName(word).replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')}\b`,
    'i',
  ).test(bareName(said))

/* ---------- which of it a request can need ---------- */

const NO_NAMES = new Set(['your', 'my', 'our', 'the', 'mr', 'mrs', 'ms', 'dr', 'miss', 'sir', 'aunt', 'uncle'])
const partsOf = (name: string) =>
  bareName(name)
    .split(' ')
    .filter((part) => part.length > 1 && !NO_NAMES.has(part))
const isIn = (part: string, there: string) => ` ${there} `.includes(` ${part} `) || ` ${there} `.includes(` ${part}s `)
/** They say this person's name, or the word they have for them. "Sam" is meant by "Sam", and both Sams are then. */
export function isNamed({ words, body: { name = '' } }: Pick<Person, 'words' | 'body'>, said: string) {
  const there = nameText(said)
  return namesOf(words, name).some((one) => isIn(one, there))
}
/** Exactly this one, and nothing beside it: "Maya", "my sister", "Maya Okafor". */
export const isCalled = ({ words, body: { name = '' } }: Pick<Person, 'words' | 'body'>, said: string) =>
  namesOf(words, name).includes(bareCalled(said))
/** All of a name that has more than one word, so nobody else is meant: "Peter Obi" between two Peters. */
export const isWhollyNamed = ({ words, body: { name = '' } }: Pick<Person, 'words' | 'body'>, said: string) =>
  [bareCalled(words), bareName(name)].some((one) => one.includes(' ') && isIn(one, nameText(said)))
const nameText = (words: string) =>
  bareName(words.replaceAll(/['’]s\b/gi, '').replaceAll(/[^\p{L}\p{M}\p{N}'’-]+|[–—/]+/gu, ' '))
const namesOf = (words: string, name: string) => {
  const called = bareCalled(words)
  return [
    called,
    bareName(name),
    ...(IS_KIN.test(called) ? [] : partsOf(words).slice(0, 1)),
    ...partsOf(name).slice(0, 1),
  ].filter(Boolean)
}
// Index private names once per request. Including full names preserves
// titles and kinship terms as well as the first-name and possessive rules.
export function mentionsClosed(closed: readonly Person[]) {
  const names = new Map<string, Set<string>>()
  for (const { words, body } of closed)
    for (const key of namesOf(words, body.name ?? '')) {
      const first = key.split(' ')[0]!
      if (!names.has(first)) names.set(first, new Set())
      names.get(first)!.add(key)
    }
  return (words: string) => {
    if (!names.size) return false
    const line = nameText(words)
    for (const part of line.split(' ')) {
      for (const key of part.endsWith('s') ? [part, part.slice(0, -1)] : [part]) {
        const candidates = names.get(key)
        if (candidates) for (const name of candidates) if (isIn(name, line)) return true
      }
    }
    return false
  }
}
const LONG_ENOUGH = 4
/** How many letters are different, and never more than one: "Gozi" and "Ngozi". */
function isOneOff(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false
  const [short, long] = a.length <= b.length ? [a, b] : [b, a],
    from = [...short].findIndex((letter, i) => letter !== long[i]),
    at = from < 0 ? short.length : from
  return short.slice(at + (short.length === long.length ? 1 : 0)) === long.slice(at + 1)
}
/** Spelled with the fingers, a name can come out one letter wrong. Then it may have been this one. */
export function isNearlyNamed(person: Pick<Person, 'words' | 'body'>, said: string) {
  const names = [...partsOf(person.words).slice(0, 1), ...partsOf(person.body.name ?? '').slice(0, 1)].filter(
    (part) => part.length >= LONG_ENOUGH,
  )
  const there = [...said.matchAll(/\p{Lu}[\p{L}\p{M}]+/gu)]
    .map(([word]) => bareName(word))
    .filter((word) => word.length >= LONG_ENOUGH)
  return !isNamed(person, said) && names.some((name) => there.some((word) => isOneOff(name, word)))
}

/** Both lie there already, or one like it. "You're in Lisbon" and "You're in Rome": the newer one is true. */
export const isSameLine = (a: string, b: string) => bareName(a) === bareName(b)
export const isSamePerson = (called: string, { words, body: { name } }: Pick<Person, 'words' | 'body'>) =>
  bareCalled(words) === bareCalled(called) || (name !== undefined && bareName(name) === bareName(called))
