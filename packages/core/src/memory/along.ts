// What goes along with a request, and whether a line is really theirs.
import { bareName, type Body, type From } from '../kept/thing.ts'
import { factsChanged, factsIn, hasNot, namesChanged } from '../signing/same-words.ts'
import { isFact, isPerson, type Fact, type Kept, type Person } from './keeping.ts'
import { isClose, SAYS_REMEMBER } from './never.ts'
import { asLine } from './told.ts'
import { isOver } from './until.ts'
import { bareCalled, isNamed, isNearlyNamed, mentionsClosed } from './who.ts'

/** So many lines go along with one request. The newest, when there are more. */
const MOST_ALONG = 60
export type Along = {
  people: (Person & { isNearly?: true })[]
  /** How they like it. */ how: Fact[]
  /** What's true about them now. */ facts: Fact[]
}
/** What goes along with a request: whoever they name, how they like it, and what's true about them. Nothing they closed, unless they name it themselves. Nothing that's over. The newest first. */
export function alongWith<T extends Kept>(
  all: readonly T[],
  said: string,
  now = Date.now(),
): Along & { available: T[] } {
  // A modal “May I” is not a request about a person called May.
  const namesInRequest = said.replace(/^\s*(?:may|will|can)\s+(?:i|you|we|they|he|she)\b/i, '')
  const named = (one: Person) => isNamed(one, one.body.quiet ? namesInRequest : said)
  const everybody = all.filter(isPerson),
    people = everybody.flatMap((one) =>
      named(one) ? [one] : !one.body.quiet && isNearlyNamed(one, said) ? [{ ...one, isNearly: true as const }] : [],
    )
  // "Never bring up Tom" also closes "Tom owes you money", wherever that stands.
  const closed = everybody.filter(({ body }) => body.quiet).filter((one) => !named(one))
  const blocked = mentionsClosed(closed),
    privateIds = new Set(closed.map((one) => one.id))
  // Search terms from the model cannot reopen a private line. Only the
  // person's own request can do that. Apply this before either result limit.
  const available = all.filter((one) => {
    if (isPerson(one)) return !privateIds.has(one.id)
    if (!isFact(one)) return false
    const { words, body } = one
    return !isOver(body, now) && !blocked(`${words} ${body.about ?? ''}`) && (!body.quiet || isSaidIn(words, said))
  })
  const lines = available.filter(isFact)
  const isAboutOne = ({ about }: Body<'fact'>) =>
    !about ||
    people.some((one) => bareCalled(one.words) === bareCalled(about)) ||
    isNamed({ words: about, body: { from: NOWHERE } }, said)
  return {
    available,
    people: people.slice(0, MOST_ALONG),
    how: lines.filter(({ body }) => body.isHow && isAboutOne(body)).slice(0, MOST_ALONG),
    facts: lines.filter(({ body }) => !body.isHow && isAboutOne(body)).slice(0, MOST_ALONG),
  }
}
const NOWHERE: From = { at: '', by: 'sent' }

/* ---------- which words tell something ---------- */

/** Too common to tell anything about somebody. */
const COMMON = new Set(
  'a an the this that these those there here is are was were be been being am do does did done have has had having can could will would shall should may might must need want wants like likes love prefer prefers to of in on at for from with without by about as into over under up down out off and or but so if then than when while because until till not no never nothing none always often usually sometimes only also too very really much many more most less some any all every each both one ones thing things day days time times now still again just it its i me my mine you your yours yourself we us our he him his she her hers they them their who whom what which where how why please kakite remember forget keep mind say says said tell tells told ask get got go goes going make makes made take takes use uses put know knows think bring stop work works live lives good well new old people person way ways lot let lets come comes don doesn didn isn aren wasn weren won couldn shouldn wouldn haven hasn hadn mustn saying'.split(
    ' ',
  ),
)
const stem = (word: string) => word.replace(/(?<=\p{L}{3})(?:ings?|ed|es|s|e|y|ies)$/u, '')
const tellingIn = (words: string) =>
  bareName(words.replaceAll(/['’](?:s|re|ve|ll|d|m|t)\b/g, ' '))
    .split(' ')
    .filter((word) => word && !COMMON.has(word) && (word.length > 2 || /\d/.test(word)))
    .map(stem)
/** Most of what a line tells is in there too. */
export const isSaidIn = (line: string, said: string) => {
  const its = tellingIn(line),
    there = new Set(tellingIn(said))
  return its.length > 0 && its.filter((word) => there.has(word)).length * 2 > its.length
}
/** "Stop saying sorry" is a "don't" too. */
const saysNot = (words: string) => hasNot(words) || /\bstop\b/i.test(words)
/** "Does she say yes to everything?" tells nothing. "Can you remember that I can't eat nuts?" does. */
const toldIn = (said: string) =>
  said
    .split(/(?<=[.!?\n])\s*/)
    .filter((one) => !one.trimEnd().endsWith('?') || SAYS_REMEMBER.test(one))
    .join(' ')
/** Everything a line tells was signed or typed by them. Somebody else's email can't put a word of its own into it. The day it ends is worked out by us, so that's left out. */
export function isTheirOwn(line: string, all: string) {
  const said = toldIn(all),
    its = line.replace(/\buntil \d{1,2} \p{Lu}\p{L}+(?: \d{4})?/u, ''),
    as = asLine(said),
    there = new Set([...tellingIn(as), ...tellingIn(said)])
  const added = factsChanged(as, its).added.filter((one) => one !== 'not'),
    names = namesChanged(as, its).added.filter((name) => !there.has(stem(bareName(name))))
  return (
    tellingIn(its).every((word) => there.has(word)) && !added.length && !names.length && saysNot(its) === saysNot(as)
  )
}
/** What only the memory knew, and now stands in these words. `given`: all they said for this, and what it answers. In a letter it's theirs to say, and in an answer it's where that's from. */
export function broughtUp<T extends Pick<Fact, 'words' | 'body'>>(
  text: string,
  given: string,
  lines: readonly T[],
): T[] {
  const there = new Set(tellingIn(text)),
    known = new Set(tellingIn(given))
  return lines.filter(({ words, body }) => {
    if (body.isHow) return false
    const its = [...new Set(tellingIn(words))].filter((word) => !known.has(word)),
      found = its.filter((word) => there.has(word)),
      names = new Set(factsIn(`So ${words}`).map((one) => stem(bareName(one))))
    return found.length > 0 && (found.some((word) => names.has(word) || isClose(word)) || found.length * 2 > its.length)
  })
}
