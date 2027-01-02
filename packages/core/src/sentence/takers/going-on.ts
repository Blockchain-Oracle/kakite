// "How far is the card?", and the same order once more while it's still at it. What goes on answers both, so nobody has to think about it, and nothing is done twice.
import { bareName } from '../../kept/thing.ts'
import { isInBox, type Running, type Taker } from '../here.ts'

/** Said around it, and it changes nothing. */
const AROUND = /^(?:(?:so|and|ok|okay|hey|kakite) )+|(?: (?:now|yet|already|so far|please))+$/g
const NAME = '(.+?)',
  OVER = '(?:done|ready|finished)',
  LEFT = '(?:left|to go)',
  LONG = '(?:long|much time|much longer|many minutes)'
/** How people ask it. What's in the group is what they ask about. */
const FAR = [
    `how far (?:are|is) (?:you|it) with ${NAME}`,
    `how far (?:is|are|did|have|has) ${NAME}(?: (?:come|got|gotten|get|along))*`,
    `(?:is|are) ${NAME} ${OVER}`,
    `(?:what are|whats) (you) (?:doing|working on|at)`,
  ],
  /** Only something with an end can say that. */ UNTIL = [
    `how ${LONG} (?:is|are) (?:there )?${LEFT}(?: (?:on|for|until|till) ${NAME})?`,
    `how ${LONG} (?:do|does|will) ${NAME}(?: still)? (?:have|need|take)(?: ${LEFT})?`,
    `how long (?:until|till) ${NAME}(?: is ${OVER})?`,
    `when (?:is|are|will) ${NAME}(?: be)? ${OVER}`,
  ]
const asks = (all: string[]) => all.map((one) => new RegExp(`^${one}$`)),
  far = asks(FAR),
  until = asks(UNTIL)
/** Nothing is named, so it's whatever goes on. */
const ANY = new Set(['you', 'it', 'that', 'this', 'i', 'we', 'they', 'everything', 'all of it']),
  /** And these mean all of it. */ ALL = new Set(['you', 'they', 'everything', 'all of it'])

/** "Mom’s", "moms" and "mom" are the same here. */
const wordsOf = (said: string) =>
  bareName(said)
    .split(' ')
    .map((word) => word.replace(/(?<=..)s$/, ''))
const isMeant = (name: string, { called = [], asked = '' }: Running) => {
  const all = new Set(wordsOf([...called, asked].join(' ')))
  return wordsOf(name.replace(/^(?:the|my|our|that|this) /, '')).every((word) => all.has(word))
}
const heard = (all: RegExp[], said: string) => {
  for (const one of all) {
    const its = one.exec(said)
    if (its) return { name: its[1] ?? 'it' }
  }
  return undefined
}
/** In a text box that's a sentence to somebody else. */

export const goingOn: Taker = ({ words }, here) => {
  const on = here.running.filter(({ can }) => can.includes('tell')).toSorted((a, b) => b.at - a.at),
    said = bareName(words),
    same = on.find(({ asked }) => asked && bareName(asked) === said)
  if (same) return { is: 'goes-on', id: same.id, why: 'twice' }
  if (isInBox(here)) return undefined
  const bare = said.replaceAll(AROUND, ''),
    isFar = heard(far, bare),
    its = isFar ?? heard(until, bare)
  if (!its) return undefined
  const isAll = ALL.has(its.name),
    // Waiting for people is no work of Kakite's, so it only counts when they ask about everything.
    ofThem = on.filter(({ is }) => (isFar || is === 'due') && (is !== 'round' || isAll)),
    isAny = ANY.has(its.name),
    meant = ofThem.find((one) => isAny || isMeant(its.name, one))
  if (meant) return { is: 'goes-on', id: meant.id, why: ofThem.length > 1 && isAll ? 'all' : 'how far' }
  // "How far is it?" can be about a town. "How far are you?" can't.
  return its.name === 'you' ? { is: 'nothing-runs', wanted: 'how far' } : undefined
}
